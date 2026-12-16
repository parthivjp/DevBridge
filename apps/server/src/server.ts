import "dotenv/config";
import { createServer } from "node:http";
import { Server as SocketServer } from "socket.io";
import { loadEnv } from "./config/env";
import { createApp } from "./utils/app";
import { registerSessionHandlers } from "./sockets/sessionHandlers";
import { createSupabaseAdmin } from "./config/supabase";
import { SessionRepository } from "./modules/sessions/repository";
import { MessageRepository } from "./modules/messages/repository";
import { SnapshotRepository } from "./modules/snapshots/repository";
import { clearLiveEditorState, flushEditorSnapshot } from "./modules/snapshots/runtime";
import { publishSessionEnded, publishSystemMessage } from "./modules/sessions/events";

const env = loadEnv();
const app = createApp(env);
const httpServer = createServer(app);
const io = new SocketServer(httpServer, {
  cors: { origin: env.WEB_ORIGIN, credentials: true }
});

io.on("connection", (socket) => {
  socket.emit("socket:ready", { socketId: socket.id });
});
registerSessionHandlers(io, env);

const admin = createSupabaseAdmin(env);
const sessions = new SessionRepository(admin);
const messages = new MessageRepository(admin);
const snapshots = new SnapshotRepository(admin);

async function endExpiredSessions() {
  const expired = await sessions.listExpiredActive(new Date().toISOString());
  for (const session of expired) {
    await flushEditorSnapshot(session.id, snapshots);
    const ended = await sessions.transition(session.id, "active", {
      status: "ended",
      ended_at: new Date().toISOString()
    });
    if (!ended) continue;
    const message = await messages.add({
      sessionId: session.id,
      senderId: null,
      type: "system",
      content: "Session ended because it timed out"
    });
    publishSystemMessage({ sessionId: session.id, message });
    publishSessionEnded({ sessionId: session.id });
    clearLiveEditorState(session.id);
  }
}

const sessionExpiryTimer = setInterval(() => {
  void endExpiredSessions().catch((error: unknown) => {
    const name = error instanceof Error ? error.name : "UnknownError";
    console.error(JSON.stringify({ event: "session_expiry_failed", name }));
  });
}, 60_000);
sessionExpiryTimer.unref();
void endExpiredSessions().catch((error: unknown) => {
  const name = error instanceof Error ? error.name : "UnknownError";
  console.error(JSON.stringify({ event: "session_expiry_failed", name }));
});

httpServer.listen(env.PORT, () => {
  process.stdout.write(`DevBridge server listening on http://localhost:${env.PORT}\n`);
});

process.on("SIGTERM", () => {
  clearInterval(sessionExpiryTimer);
  io.close();
  httpServer.close();
});
