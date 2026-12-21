import type { Server as SocketServer, Socket } from "socket.io";
import {
  chatMessageSchema,
  editorUpdateSchema,
  joinSocketSchema,
  mediaStateSchema,
  peerReadySchema,
  signalingMessageSchema,
  socketEvents
} from "@devbridge/shared";
import type { ServerEnv } from "../config/env";
import { createSupabaseAdmin } from "../config/supabase";
import { AuthRepository } from "../modules/auth/repository";
import { MessageRepository } from "../modules/messages/repository";
import { SessionRepository } from "../modules/sessions/repository";
import { SnapshotRepository } from "../modules/snapshots/repository";
import {
  getLiveEditorState,
  scheduleSnapshot,
  setLiveEditorState,
  type LiveEditorState
} from "../modules/snapshots/runtime";
import { sessionEvents } from "../modules/sessions/events";
import { verifySocketToken } from "./auth";

type AsyncSocketHandler = (payload: unknown) => Promise<unknown>;

function registerSafeEvent(socket: Socket, event: string, handler: AsyncSocketHandler): void {
  socket.on(event, (payload: unknown) => {
    void handler(payload).catch((error: unknown) => {
      const name = error instanceof Error ? error.name : "UnknownError";
      console.error(JSON.stringify({ event: "socket_event_failed", eventName: event, socketId: socket.id, name }));
      socket.emit(socketEvents.error, { code: "INTERNAL_ERROR", message: "Unable to process this session action" });
    });
  });
}

export function registerSessionHandlers(io: SocketServer, env: ServerEnv) {
  const admin = createSupabaseAdmin(env);
  const sessions = new SessionRepository(admin);
  const profiles = new AuthRepository(admin);
  const messages = new MessageRepository(admin);
  const snapshots = new SnapshotRepository(admin);
  const socketCounts = new Map<string, { chat: number[]; editor: number[]; signal: number[] }>();

  sessionEvents.on("system-message", ({ sessionId, message }: { sessionId: string; message: unknown }) => {
    io.to(`session:${sessionId}`).emit(socketEvents.systemMessage, message);
  });
  sessionEvents.on("session-started", ({ sessionId }: { sessionId: string }) => {
    io.to(`session:${sessionId}`).emit(socketEvents.sessionStarted, { sessionId });
  });
  sessionEvents.on("session-ended", ({ sessionId }: { sessionId: string }) => {
    io.to(`session:${sessionId}`).emit(socketEvents.sessionEnded, { sessionId });
    io.in(`session:${sessionId}`).socketsLeave(`session:${sessionId}`);
  });

  io.use(async (socket, next) => {
    const origin = socket.handshake.headers.origin;
    if (origin !== env.WEB_ORIGIN) return next(new Error("Origin not allowed"));
    const token = socket.handshake.auth?.token;
    const verified = await verifySocketToken(env, token);
    if (!verified) return next(new Error("Authentication required"));
    socket.data.userId = verified.userId;
    socket.data.tokenExpiresAt = verified.expiresAt;
    next();
  });

  io.on("connection", (socket) => {
    socketCounts.set(socket.id, { chat: [], editor: [], signal: [] });
    const expiryDelay = Number(socket.data.tokenExpiresAt) - Date.now();
    const tokenExpiry = setTimeout(() => socket.disconnect(true), Math.max(0, expiryDelay));

    socket.on("disconnect", () => {
      clearTimeout(tokenExpiry);
      socketCounts.delete(socket.id);
      const room = socket.data.sessionId as string | undefined;
      if (room) {
        socket.leave(`session:${room}`);
        socket.to(`session:${room}`).emit(socketEvents.peerStatus, { connected: false, userId: socket.data.userId });
        void (async () => {
          const session = await sessions.findById(room);
          if (session?.status !== "active") return;
          const role = socket.data.role === "mentor" ? "Mentor" : "Student";
          const message = await messages.add({
            sessionId: room,
            senderId: null,
            type: "system",
            content: `${role} disconnected`
          });
          io.to(`session:${room}`).emit(socketEvents.systemMessage, message);
        })().catch((error: unknown) => {
          const name = error instanceof Error ? error.name : "UnknownError";
          console.error(JSON.stringify({ event: "socket_disconnect_cleanup_failed", socketId: socket.id, name }));
        });
      }
    });

    registerSafeEvent(socket, socketEvents.joinSession, async (rawPayload) => {
      const parsed = joinSocketSchema.safeParse(rawPayload);
      if (!parsed.success) return socket.emit(socketEvents.error, { code: "VALIDATION_ERROR", message: "Invalid session join" });
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session) return socket.emit(socketEvents.error, { code: "NOT_FOUND", message: "Session not found" });
      if (session.status === "ended") return socket.emit(socketEvents.error, { code: "SESSION_ENDED", message: "Session has ended" });
      if (new Date(session.expires_at).getTime() <= Date.now()) {
        return socket.emit(socketEvents.error, { code: "SESSION_EXPIRED", message: "This session has expired" });
      }
      if (session.mentor_id !== socket.data.userId && session.student_id !== socket.data.userId) {
        return socket.emit(socketEvents.error, { code: "FORBIDDEN", message: "You are not a participant" });
      }
      const previousSession = socket.data.sessionId as string | undefined;
      if (previousSession && previousSession !== session.id) {
        socket.leave(`session:${previousSession}`);
      }
      socket.data.sessionId = session.id;
      socket.join(`session:${session.id}`);
      const peerSockets = await io.in(`session:${session.id}`).fetchSockets();
      const peer = peerSockets.find((member) => member.id !== socket.id && member.data.userId !== socket.data.userId);
      socket.emit(socketEvents.peerStatus, { connected: Boolean(peer), userId: peer?.data.userId ?? null });
      const profile = await profiles.getProfile(socket.data.userId);
      socket.data.role = profile?.role;
      const history = await messages.list(session.id);
      socket.emit(socketEvents.chatHistory, { messages: history });
      const liveState = getLiveEditorState(session.id);
      let state: LiveEditorState | { content: string; language: typeof session.language; version: number; senderId: null };
      if (liveState) {
        state = liveState;
      } else {
        const latest = await snapshots.latest(session.id);
        if (latest) {
          state = {
            content: latest.content,
            language: latest.language,
            version: 0,
            senderId: latest.updated_by
          };
          setLiveEditorState(session.id, state);
        } else {
          state = { content: "", language: session.language, version: 0, senderId: null };
        }
      }
      socket.emit(socketEvents.syncState, state);
      socket.emit(socketEvents.sessionJoined, { sessionId: session.id });
      socket.to(`session:${session.id}`).emit(socketEvents.peerStatus, { connected: true, userId: socket.data.userId });
    });

    registerSafeEvent(socket, socketEvents.leaveSession, async (rawPayload) => {
      const parsed = joinSocketSchema.safeParse(rawPayload);
      if (!parsed.success || parsed.data.sessionId !== socket.data.sessionId) return;
      socket.leave(`session:${parsed.data.sessionId}`);
      socket.data.sessionId = undefined;
      socket.to(`session:${parsed.data.sessionId}`).emit(socketEvents.peerStatus, { connected: false, userId: socket.data.userId });
    });

    registerSafeEvent(socket, socketEvents.syncRequest, async (rawPayload) => {
      const parsed = joinSocketSchema.safeParse(rawPayload);
      if (!parsed.success || parsed.data.sessionId !== socket.data.sessionId) return;
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session || session.status !== "active" || new Date(session.expires_at).getTime() <= Date.now()) return;
      const state = getLiveEditorState(parsed.data.sessionId);
      if (state) socket.emit(socketEvents.syncState, state);
    });

    registerSafeEvent(socket, socketEvents.editorUpdate, async (rawPayload) => {
      const parsed = editorUpdateSchema.safeParse(rawPayload);
      if (!parsed.success) return socket.emit(socketEvents.error, { code: "VALIDATION_ERROR", message: "Invalid editor update" });
      if (parsed.data.sessionId !== socket.data.sessionId) return;
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session || session.status !== "active" || new Date(session.expires_at).getTime() <= Date.now()) {
        return socket.emit(socketEvents.error, { code: session?.status === "ended" ? "SESSION_ENDED" : "SESSION_INACTIVE", message: "This session is not active" });
      }
      const current = getLiveEditorState(session.id);
      if (current && parsed.data.version < current.version) {
        return socket.emit(socketEvents.syncState, current);
      }
      if (current && parsed.data.version === current.version && parsed.data.senderId === current.senderId) return;
      if (parsed.data.senderId !== socket.data.userId) return;
      const bucket = socketCounts.get(socket.id)?.editor;
      if (bucket) {
        const now = Date.now();
        bucket.push(now);
        while (bucket.length && bucket[0]! < now - 1000) bucket.shift();
        if (bucket.length > 30) return socket.disconnect(true);
      }
      const state = {
        content: parsed.data.content,
        language: parsed.data.language,
        version: (current?.version ?? 0) + 1,
        senderId: parsed.data.senderId
      };
      setLiveEditorState(session.id, state);
      io.to(`session:${session.id}`).emit(socketEvents.editorUpdate, state);
      scheduleSnapshot(session.id, snapshots);
    });

    registerSafeEvent(socket, socketEvents.chatMessage, async (rawPayload) => {
      const parsed = chatMessageSchema.safeParse(rawPayload);
      if (!parsed.success) return socket.emit(socketEvents.error, { code: "VALIDATION_ERROR", message: "Invalid chat message" });
      if (parsed.data.sessionId !== socket.data.sessionId) return;
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session || session.status !== "active" || new Date(session.expires_at).getTime() <= Date.now()) {
        return socket.emit(socketEvents.error, { code: session?.status === "ended" ? "SESSION_ENDED" : "SESSION_INACTIVE", message: "This session is not active" });
      }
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

    registerSafeEvent(socket, socketEvents.signaling, async (rawPayload) => {
      const parsed = signalingMessageSchema.safeParse(rawPayload);
      if (!parsed.success) return socket.emit(socketEvents.error, { code: "VALIDATION_ERROR", message: "Invalid signaling payload" });
      if (parsed.data.sessionId !== socket.data.sessionId) return;
      if ((parsed.data.type === "offer" && socket.data.role !== "mentor") ||
          (parsed.data.type === "answer" && socket.data.role !== "student")) {
        return socket.emit(socketEvents.error, { code: "FORBIDDEN", message: "Invalid signaling role" });
      }
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session || session.status !== "active" || new Date(session.expires_at).getTime() <= Date.now()) return;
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

    registerSafeEvent(socket, socketEvents.mediaState, async (rawPayload) => {
      const parsed = mediaStateSchema.safeParse(rawPayload);
      if (!parsed.success || parsed.data.sessionId !== socket.data.sessionId) return;
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session || session.status !== "active" || new Date(session.expires_at).getTime() <= Date.now()) return;
      socket.to(`session:${socket.data.sessionId}`).emit(socketEvents.mediaState, {
        sessionId: parsed.data.sessionId,
        userId: socket.data.userId,
        microphone: parsed.data.microphone,
        camera: parsed.data.camera
      });
    });

    registerSafeEvent(socket, socketEvents.peerReady, async (rawPayload) => {
      const parsed = peerReadySchema.safeParse(rawPayload);
      if (!parsed.success || parsed.data.sessionId !== socket.data.sessionId) return;
      const session = await sessions.findById(parsed.data.sessionId);
      if (!session || session.status !== "active") return;
      socket.to(`session:${session.id}`).emit(socketEvents.peerReady, {
        sessionId: session.id,
        userId: socket.data.userId
      });
    });
  });
}
