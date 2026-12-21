import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import type { ServerEnv } from "../config/env";
import { createAuthRouter } from "../modules/auth/routes";
import { createSessionRouter } from "../modules/sessions/routes";
import { attachRequestId } from "../middleware/requestId";
import { errorHandler } from "../middleware/errorHandler";

export function createApp(env: ServerEnv) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(attachRequestId);
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  app.use(express.json({ limit: "256kb" }));
  app.use(rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false
  }));
  app.use("/api/auth", createAuthRouter(env));
  app.use("/api/sessions", createSessionRouter(env));
  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });
  app.use(errorHandler);
  return app;
}
