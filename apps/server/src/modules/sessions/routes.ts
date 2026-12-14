import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { createSessionSchema, joinSessionParamsSchema, joinSessionQuerySchema, sessionIdParamsSchema } from "@devbridge/shared";
import type { ServerEnv } from "../../config/env";
import { createSupabaseAdmin } from "../../config/supabase";
import { requireAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { AuthRepository } from "../auth/repository";
import { MessageRepository } from "../messages/repository";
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

export function createSessionRouter(env: ServerEnv) {
  const router = Router();
  const admin = createSupabaseAdmin(env);
  const sessions = new SessionRepository(admin);
  const profiles = new AuthRepository(admin);
  const messages = new MessageRepository(admin);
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
    return response.status(201).json({ session: created, inviteToken: token });
  });

  router.get("/", async (request, response) => {
    return response.json({ sessions: await sessions.listForUser(request.authUser!.id) });
  });

  router.get("/:id", async (request, response) => {
    const parsed = sessionIdParamsSchema.safeParse(request.params);
    if (!parsed.success) return response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid session id" } });
    const session = await sessions.findById(parsed.data.id);
    if (!session || !participant(session, request.authUser!.id)) {
      return response.status(404).json({ error: { code: "NOT_FOUND", message: "Session not found" } });
    }
    return response.json({ session });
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
    const joined = session.student_id === request.authUser!.id
      ? session
      : await sessions.join(session.id, request.authUser!.id);
    if (session.student_id !== request.authUser!.id) {
      await messages.add({ sessionId: session.id, senderId: null, type: "system", content: "A student joined the session" });
    }
    return response.json({ session: joined });
  });

  router.post("/:id/start", async (request, response) => {
    const params = sessionIdParamsSchema.safeParse(request.params);
    if (!params.success) return response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid session id" } });
    const session = await sessions.findById(params.data.id);
    if (!session) return response.status(404).json({ error: { code: "NOT_FOUND", message: "Session not found" } });
    if (session.mentor_id !== request.authUser!.id) return response.status(403).json({ error: { code: "FORBIDDEN", message: "Only the session mentor can start it" } });
    if (session.status === "ended") return response.status(409).json({ error: { code: "SESSION_ENDED", message: "This session has ended" } });
    if (session.status === "active") return response.json({ session });
    if (!session.student_id) return response.status(409).json({ error: { code: "STUDENT_REQUIRED", message: "A student must join before starting" } });
    const started = await sessions.transition(session.id, { status: "active", started_at: new Date().toISOString() });
    await messages.add({ sessionId: session.id, senderId: null, type: "system", content: "Session started" });
    return response.json({ session: started });
  });

  router.post("/:id/end", async (request, response) => {
    const params = sessionIdParamsSchema.safeParse(request.params);
    if (!params.success) return response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid session id" } });
    const session = await sessions.findById(params.data.id);
    if (!session) return response.status(404).json({ error: { code: "NOT_FOUND", message: "Session not found" } });
    if (session.mentor_id !== request.authUser!.id) return response.status(403).json({ error: { code: "FORBIDDEN", message: "Only the session mentor can end it" } });
    if (session.status === "ended") return response.json({ session });
    const ended = await sessions.transition(session.id, { status: "ended", ended_at: new Date().toISOString() });
    await messages.add({ sessionId: session.id, senderId: null, type: "system", content: "Session ended" });
    return response.json({ session: ended });
  });

  return router;
}
