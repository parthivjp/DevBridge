import "dotenv/config";
import { createServer } from "node:http";
import { Server as SocketServer } from "socket.io";
import { loadEnv } from "./config/env";
import { createApp } from "./utils/app";
import { registerSessionHandlers } from "./sockets/sessionHandlers";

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

httpServer.listen(env.PORT, () => {
  process.stdout.write(`DevBridge server listening on http://localhost:${env.PORT}\n`);
});
