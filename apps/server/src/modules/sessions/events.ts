import { EventEmitter } from "node:events";
import type { MessageRecord } from "../messages/repository";

type SessionMessageEvent = { sessionId: string; message: MessageRecord };
type SessionEvent = { sessionId: string };

export const sessionEvents = new EventEmitter();

export function publishSystemMessage(event: SessionMessageEvent): void {
  sessionEvents.emit("system-message", event);
}

export function publishSessionStarted(event: SessionEvent): void {
  sessionEvents.emit("session-started", event);
}

export function publishSessionEnded(event: SessionEvent): void {
  sessionEvents.emit("session-ended", event);
}
