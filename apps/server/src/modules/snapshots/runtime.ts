import type { Language } from "@devbridge/shared";
import type { SnapshotRepository } from "./repository";

export type LiveEditorState = {
  content: string;
  language: Language;
  version: number;
  senderId: string;
};

const editorStates = new Map<string, LiveEditorState>();
const snapshotTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function getLiveEditorState(sessionId: string): LiveEditorState | undefined {
  return editorStates.get(sessionId);
}

export function setLiveEditorState(sessionId: string, state: LiveEditorState): void {
  editorStates.set(sessionId, state);
}

export function scheduleSnapshot(sessionId: string, snapshots: SnapshotRepository): void {
  const existingTimer = snapshotTimers.get(sessionId);
  if (existingTimer) clearTimeout(existingTimer);
  snapshotTimers.set(sessionId, setTimeout(() => {
    const state = editorStates.get(sessionId);
    snapshotTimers.delete(sessionId);
    if (!state) return;
    void snapshots.save({
      sessionId,
      language: state.language,
      content: state.content,
      updatedBy: state.senderId
    }).catch((error: unknown) => {
      const name = error instanceof Error ? error.name : "UnknownError";
      console.error(JSON.stringify({ event: "snapshot_save_failed", sessionId, name }));
    });
  }, 500));
}

export async function flushEditorSnapshot(sessionId: string, snapshots: SnapshotRepository): Promise<void> {
  const timer = snapshotTimers.get(sessionId);
  if (timer) clearTimeout(timer);
  snapshotTimers.delete(sessionId);
  const state = editorStates.get(sessionId);
  if (!state) return;
  await snapshots.save({
    sessionId,
    language: state.language,
    content: state.content,
    updatedBy: state.senderId
  });
}

export function clearLiveEditorState(sessionId: string): void {
  const timer = snapshotTimers.get(sessionId);
  if (timer) clearTimeout(timer);
  snapshotTimers.delete(sessionId);
  editorStates.delete(sessionId);
}
