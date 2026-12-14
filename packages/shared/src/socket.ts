import type { z } from "zod";
import { chatMessageSchema, editorUpdateSchema, signalingMessageSchema } from "./schemas";

export const socketEvents = {
  joinSession: "session:join",
  leaveSession: "session:leave",
  syncRequest: "editor:sync-request",
  syncState: "editor:sync-state",
  editorUpdate: "editor:update",
  chatMessage: "chat:message",
  chatHistory: "chat:history",
  systemMessage: "chat:system",
  signaling: "webrtc:signal",
  mediaState: "webrtc:media-state",
  peerStatus: "webrtc:peer-status",
  error: "socket:error"
} as const;

export type ChatMessagePayload = z.infer<typeof chatMessageSchema>;
export type EditorUpdatePayload = z.infer<typeof editorUpdateSchema>;
export type SignalingPayload = z.infer<typeof signalingMessageSchema>;
