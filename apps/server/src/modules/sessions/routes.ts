import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { createSessionSchema, joinSessionParamsSchema, joinSessionQuerySchema, sessionIdParamsSchema } from "@devbridge/shared";
import type { ServerEnv } from "../../config/env";
import { createSupabaseAdmin } from "../../config/supabase";
import { requireAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { AuthRepository } from "../auth/repository";
import { MessageRepository } from "../messages/repository";
import { SnapshotRepository } from "../snapshots/repository";
import { flushEditorSnapshot } from "../snapshots/runtime";
import {
  publishSessionEnded,
  publishSessionStarted,
  publishSystemMessage
} from "./events";
import { clearLiveEditorState } from "../snapshots/runtime";
import { SessionRepository, type SessionRecord } from "./repository";
import { transitionSessionStatus } from "./state";

function hashInvite(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function compareInvite(expectedHash: string, token: string): boolean {
  const received = Buffer.from(hashInvite(token), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

function participant(record: SessionRecord, userId: string): boolean {
  return record.mentor_id === userId || record.student_id === userId;
}

function publicSession(record: SessionRecord) {
  const { invite_token_hash: _inviteTokenHash, ...safeRecord } = record;
  return safeRecord;
}

export function createSessionRouter(env: ServerEnv) {
  const router = Router();
  const admin = createSupabaseAdmin(env);
  const sessions = new SessionRepository(admin);
  const profiles = new AuthRepository(admin);
  const messages = new MessageRepository(admin);
  const snapshots = new SnapshotRepository(admin);
  const auth = requireAuth(env);
  router.use(auth);

  router.post("/", validateBody(createSessionSchema), async (request, response) => {
    const profile = await profiles.getProfile(request.authUser!.id);
    if (profile?.role !== "mentor") {
      return response.status(403).json({ error: { code: "FORBIDDEN", message: "Only mentors can create sessions" } });
    }
    const token = randomBytes(32).toString("base64url");
    const created = await sessions.create({
      mentorId: request.authUser!.id,
      title: request.body.title,
      language: request.body.language,
      inviteTokenHash: hashInvite(token)
    });
    return response.status(201).json({ session: publicSession(created), inviteToken: token });
  });

  router.get("/", async (request, response) => {
    const records = await sessions.listForUser(request.authUser!.id);
    return response.json({ sessions: records.map(publicSession) });
  });

  router.get("/:id", async (request, response) => {
    const parsed = sessionIdParamsSchema.safeParse(request.params);
    if (!parsed.success) return response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid session id" } });
    const session = await sessions.findById(parsed.data.id);
    if (!session || !participant(session, request.authUser!.id)) {
      return response.status(404).json({ error: { code: "NOT_FOUND", message: "Session not found" } });
    }
    return response.json({ session: publicSession(session) });
  });

  router.post("/:id/invite", async (request, response) => {
    const parsed = sessionIdParamsSchema.safeParse(request.params);
    if (!parsed.success) return response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid session id" } });
    const session = await sessions.findById(parsed.data.id);
    if (!session) return response.status(404).json({ error: { code: "NOT_FOUND", message: "Session not found" } });
    if (session.mentor_id !== request.authUser!.id) {
      return response.status(403).json({ error: { code: "FORBIDDEN", message: "Only the session mentor can generate an invite" } });
    }
    if (session.status !== "scheduled" || session.student_id) {
      return response.status(409).json({ error: { code: "SESSION_NOT_INVITABLE", message: "Only unassigned scheduled sessions can receive an invite" } });
    }

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const updated = await sessions.replaceInviteToken(
      session.id,
      request.authUser!.id,
      hashInvite(token),
      expiresAt
    );
    if (!updated) {
      return response.status(409).json({ error: { code: "SESSION_NOT_INVITABLE", message: "This session changed before an invite could be generated" } });
    }
    return response.json({ session: publicSession(updated), inviteToken: token });
  });

  router.post("/:id/join", async (request, response) => {
    const params = joinSessionParamsSchema.safeParse(request.params);
    const query = joinSessionQuerySchema.safeParse(request.query);
    if (!params.success || !query.success) {
      return response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid join link" } });
    }
    const profile = await profiles.getProfile(request.authUser!.id);
    if (profile?.role !== "student") {
      return response.status(403).json({ error: { code: "FORBIDDEN", message: "Only students can join via link" } });
    }
    const session = await sessions.findById(params.data.id);
    if (!session) return response.status(404).json({ error: { code: "NOT_FOUND", message: "Session not found" } });
    if (session.status === "ended") return response.status(409).json({ error: { code: "SESSION_ENDED", message: "This session has ended" } });
    if (new Date(session.expires_at).getTime() <= Date.now()) return response.status(410).json({ error: { code: "INVITE_EXPIRED", message: "This invite link has expired" } });
    if (!compareInvite(session.invite_token_hash, query.data.invite)) return response.status(403).json({ error: { code: "INVALID_INVITE", message: "Invite link is invalid" } });
    if (session.student_id && session.student_id !== request.authUser!.id) {
      return response.status(409).json({ error: { code: "SESSION_FULL", message: "This session already has a student" } });
    }
    let joined = session.student_id === request.authUser!.id
      ? session
      : await sessions.join(session.id, request.authUser!.id, hashInvite(query.data.invite));
    if (!joined) {
      const current = await sessions.findById(session.id);
      if (current?.student_id === request.authUser!.id) {
        joined = current;
      } else {
        return response.status(409).json({ error: { code: "SESSION_FULL", message: "This session already has a student or is no longer joinable" } });
      }
    }
    if (session.student_id !== request.authUser!.id) {
      const message = await messages.add({ sessionId: session.id, senderId: null, type: "system", content: "A student joined the session" });
      publishSystemMessage({ sessionId: session.id, message });
    }
    return response.json({ session: publicSession(joined) });
  });

  router.post("/:id/start", async (request, response) => {
    const params = sessionIdParamsSchema.safeParse(request.params);
    if (!params.success) return response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid session id" } });
    const session = await sessions.findById(params.data.id);
    if (!session) return response.status(404).json({ error: { code: "NOT_FOUND", message: "Session not found" } });
    if (session.mentor_id !== request.authUser!.id) return response.status(403).json({ error: { code: "FORBIDDEN", message: "Only the session mentor can start it" } });
    if (session.status === "ended") return response.status(409).json({ error: { code: "SESSION_ENDED", message: "This session has ended" } });
    if (session.status === "active") return response.json({ session: publicSession(session) });
    if (!session.student_id) return response.status(409).json({ error: { code: "STUDENT_REQUIRED", message: "A student must join before starting" } });
    if (new Date(session.expires_at).getTime() <= Date.now()) {
      return response.status(410).json({ error: { code: "SESSION_EXPIRED", message: "This session has expired" } });
    }
    if (!transitionSessionStatus(session.status, "start")) {
      return response.status(409).json({ error: { code: "INVALID_TRANSITION", message: "This session cannot be started" } });
    }
    const started = await sessions.transition(session.id, "scheduled", { status: "active", started_at: new Date().toISOString() });
    if (!started) {
      const current = await sessions.findById(session.id);
      if (current?.status === "active") return response.json({ session: publicSession(current) });
      return response.status(409).json({ error: { code: "INVALID_TRANSITION", message: "This session changed before it could start" } });
    }
    const message = await messages.add({ sessionId: session.id, senderId: null, type: "system", content: "Session started" });
    publishSystemMessage({ sessionId: session.id, message });
    publishSessionStarted({ sessionId: session.id });
    return response.json({ session: publicSession(started) });
  });

  router.post("/:id/end", async (request, response) => {
    const params = sessionIdParamsSchema.safeParse(request.params);
    if (!params.success) return response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid session id" } });
    const session = await sessions.findById(params.data.id);
    if (!session) return response.status(404).json({ error: { code: "NOT_FOUND", message: "Session not found" } });
    if (session.mentor_id !== request.authUser!.id) return response.status(403).json({ error: { code: "FORBIDDEN", message: "Only the session mentor can end it" } });
    if (session.status === "ended") return response.json({ session: publicSession(session) });
    if (!transitionSessionStatus(session.status, "end")) {
      return response.status(409).json({ error: { code: "INVALID_TRANSITION", message: "Start the session before ending it" } });
    }
    await flushEditorSnapshot(session.id, snapshots);
    const ended = await sessions.transition(session.id, "active", { status: "ended", ended_at: new Date().toISOString() });
    if (!ended) {
      const current = await sessions.findById(session.id);
      if (current?.status === "ended") return response.json({ session: publicSession(current) });
      return response.status(409).json({ error: { code: "INVALID_TRANSITION", message: "This session changed before it could end" } });
    }
    const message = await messages.add({ sessionId: session.id, senderId: null, type: "system", content: "Session ended" });
    publishSystemMessage({ sessionId: session.id, message });
    publishSessionEnded({ sessionId: session.id });
    clearLiveEditorState(session.id);
    return response.json({ session: publicSession(ended) });
  });

  return router;
}
