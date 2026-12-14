import type { Server as SocketServer, Socket } from "socket.io";
import {
  chatMessageSchema,
  editorUpdateSchema,
  joinSocketSchema,
  signalingMessageSchema,
  socketEvents
} from "@devbridge/shared";
import type { ServerEnv } from "../config/env";
import { createSupabaseAdmin } from "../config/supabase";
import { AuthRepository } from "../modules/auth/repository";
import { MessageRepository } from "../modules/messages/repository";
import { SessionRepository } from "../modules/sessions/repository";
import { SnapshotRepository } from "../modules/snapshots/repository";
import { verifySocketToken } from "./auth";

type EditorState = {
  content: string;
  language: "javascript" | "typescript" | "python" | "java" | "cpp" | "html" | "css" | "json";
  version: number;
  senderId: string;
};

export function registerSessionHandlers(io: SocketServer, env: ServerEnv) {
  const admin = createSupabaseAdmin(env);
  const sessions = new SessionRepository(admin);
  const profiles = new AuthRepository(admin);
  const messages = new MessageRepository(admin);
  const snapshots = new SnapshotRepository(admin);
  const editorStates = new Map<string, EditorState>();
  const snapshotTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const socketCounts = new Map<string, { chat: number[]; editor: number[]; signal: number[] }>();

  io.use(async (socket, next) => {
    const origin = socket.handshake.headers.origin;
    if (origin && origin !== env.WEB_ORIGIN) return next(new Error("Origin not allowed"));
    const token = socket.handshake.auth?.token;
    const userId = await verifySocketToken(env, token);
    if (!userId) return next(new Error("Authentication required"));
    socket.data.userId = userId;
    next();
  });

  io.on("connection", (socket) => {
    socketCounts.set(socket.id, { chat: [], editor: [], signal: [] });

    socket.on("disconnect", () => {
      socketCounts.delete(socket.id);
      const room = socket.data.sessionId as string | undefined;
      if (room) {
        socket.leave(`session:${room}`);
        socket.to(`session:${room}`).emit(socketEvents.peerStatus, { connected: false, userId: socket.data.userId });
      }
    });

    socket.on(socketEvents.joinSession, async (rawPayload) => {
      const parsed = joinSocketSchema.safeParse(rawPayload);
      if (!parsed.success) return socket.emit(socketEvents.error, { code: "VALIDATION_ERROR", message: "Invalid session join" });
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session) return socket.emit(socketEvents.error, { code: "NOT_FOUND", message: "Session not found" });
      if (session.status === "ended") return socket.emit(socketEvents.error, { code: "SESSION_ENDED", message: "Session has ended" });
      if (session.mentor_id !== socket.data.userId && session.student_id !== socket.data.userId) {
        return socket.emit(socketEvents.error, { code: "FORBIDDEN", message: "You are not a participant" });
      }
      socket.data.sessionId = session.id;
      socket.join(`session:${session.id}`);
      const profile = await profiles.getProfile(socket.data.userId);
      socket.data.role = profile?.role;
      const history = await messages.list(session.id);
      socket.emit(socketEvents.chatHistory, { messages: history });
      const latest = editorStates.get(session.id) ?? await snapshots.latest(session.id);
      if (latest) {
        const state = "content" in latest && "version" in latest
          ? latest as EditorState
          : {
              content: latest.content,
              language: latest.language,
              version: 0,
              senderId: latest.updated_by
            };
        editorStates.set(session.id, state);
        socket.emit(socketEvents.syncState, state);
      }
      socket.to(`session:${session.id}`).emit(socketEvents.peerStatus, { connected: true, userId: socket.data.userId });
    });

    socket.on(socketEvents.syncRequest, async (rawPayload) => {
      const parsed = joinSocketSchema.safeParse(rawPayload);
      if (!parsed.success || parsed.data.sessionId !== socket.data.sessionId) return;
      const state = editorStates.get(parsed.data.sessionId);
      if (state) socket.emit(socketEvents.syncState, state);
    });

    socket.on(socketEvents.editorUpdate, async (rawPayload) => {
      const parsed = editorUpdateSchema.safeParse(rawPayload);
      if (!parsed.success) return socket.emit(socketEvents.error, { code: "VALIDATION_ERROR", message: "Invalid editor update" });
      if (parsed.data.sessionId !== socket.data.sessionId) return;
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session || session.status === "ended") return socket.emit(socketEvents.error, { code: "SESSION_ENDED", message: "Session has ended" });
      const current = editorStates.get(session.id);
      if (current && parsed.data.version <= current.version) return;
      if (parsed.data.senderId !== socket.data.userId) return;
      const bucket = socketCounts.get(socket.id)?.editor;
      if (bucket) {
        const now = Date.now();
        bucket.push(now);
        while (bucket.length && bucket[0]! < now - 1000) bucket.shift();
        if (bucket.length > 30) return socket.disconnect(true);
      }
      const state: EditorState = {
        content: parsed.data.content,
        language: parsed.data.language,
        version: parsed.data.version,
        senderId: parsed.data.senderId
      };
      editorStates.set(session.id, state);
      socket.to(`session:${session.id}`).emit(socketEvents.editorUpdate, state);
      const existingTimer = snapshotTimers.get(session.id);
      if (existingTimer) clearTimeout(existingTimer);
      snapshotTimers.set(session.id, setTimeout(() => {
        void snapshots.save({
          sessionId: session.id,
          language: state.language,
          content: state.content,
          updatedBy: state.senderId
        }).finally(() => snapshotTimers.delete(session.id));
      }, 500));
    });

    socket.on(socketEvents.chatMessage, async (rawPayload) => {
      const parsed = chatMessageSchema.safeParse(rawPayload);
      if (!parsed.success) return socket.emit(socketEvents.error, { code: "VALIDATION_ERROR", message: "Invalid chat message" });
      if (parsed.data.sessionId !== socket.data.sessionId) return;
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session || session.status === "ended") return socket.emit(socketEvents.error, { code: "SESSION_ENDED", message: "Session has ended" });
      const bucket = socketCounts.get(socket.id)?.chat;
      if (bucket) {
        const now = Date.now();
        bucket.push(now);
        while (bucket.length && bucket[0]! < now - 1000) bucket.shift();
        if (bucket.length > 10) return socket.disconnect(true);
      }
      const saved = await messages.add({
        sessionId: parsed.data.sessionId,
        senderId: socket.data.userId,
        type: "user",
        content: parsed.data.content
      });
      io.to(`session:${parsed.data.sessionId}`).emit(socketEvents.chatMessage, saved);
    });

    socket.on(socketEvents.signaling, async (rawPayload) => {
      const parsed = signalingMessageSchema.safeParse(rawPayload);
      if (!parsed.success) return socket.emit(socketEvents.error, { code: "VALIDATION_ERROR", message: "Invalid signaling payload" });
      if (parsed.data.sessionId !== socket.data.sessionId) return;
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session || session.status === "ended") return;
      const bucket = socketCounts.get(socket.id)?.signal;
      if (bucket) {
        const now = Date.now();
        bucket.push(now);
        while (bucket.length && bucket[0]! < now - 1000) bucket.shift();
        if (bucket.length > 120) return socket.disconnect(true);
      }
      const members = await io.in(`session:${session.id}`).fetchSockets();
      for (const member of members) {
        if (member.id !== socket.id) {
          member.emit(socketEvents.signaling, {
            ...parsed.data,
            senderId: socket.data.userId
          });
        }
      }
    });

    socket.on(socketEvents.mediaState, (rawPayload: unknown) => {
      if (typeof rawPayload !== "object" || rawPayload === null) return;
      const payload = rawPayload as { sessionId?: unknown; microphone?: unknown; camera?: unknown };
      if (
        payload.sessionId !== socket.data.sessionId ||
        typeof payload.microphone !== "boolean" ||
        typeof payload.camera !== "boolean"
      ) return;
      socket.to(`session:${socket.data.sessionId}`).emit(socketEvents.mediaState, {
        sessionId: payload.sessionId,
        userId: socket.data.userId,
        microphone: payload.microphone,
        camera: payload.camera
      });
    });
  });
}
