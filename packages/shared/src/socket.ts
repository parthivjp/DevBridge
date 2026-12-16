import type { z } from "zod";
import { chatMessageSchema, editorUpdateSchema, signalingMessageSchema } from "./schemas";

export const socketEvents = {
  joinSession: "session:join",
  sessionJoined: "session:joined",
  leaveSession: "session:leave",
  sessionStarted: "session:started",
  sessionEnded: "session:ended",
  syncRequest: "editor:sync-request",
  syncState: "editor:sync-state",
  editorUpdate: "editor:update",
  chatMessage: "chat:message",
  chatHistory: "chat:history",
  systemMessage: "chat:system",
  signaling: "webrtc:signal",
  peerReady: "webrtc:peer-ready",
  mediaState: "webrtc:media-state",
  peerStatus: "webrtc:peer-status",
  error: "socket:error"
} as const;

export type ChatMessagePayload = z.infer<typeof chatMessageSchema>;
export type EditorUpdatePayload = z.infer<typeof editorUpdateSchema>;
export type SignalingPayload = z.infer<typeof signalingMessageSchema>;
