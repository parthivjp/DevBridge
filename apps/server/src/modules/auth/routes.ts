import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { createClient } from "@supabase/supabase-js";
import { signupSchema, loginSchema } from "@devbridge/shared";
import type { ServerEnv } from "../../config/env";
import { requireAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { createSupabaseAdmin } from "../../config/supabase";
import { AuthRepository } from "./repository";

export function createAuthRouter(env: ServerEnv) {
  const router = Router();
  const admin = createSupabaseAdmin(env);
  const repository = new AuthRepository(admin);
  const publicClient = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const auth = requireAuth(env);
  const authRateLimit = rateLimit({
    windowMs: 15 * 60_000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many authentication attempts. Try again later." } }
  });

  router.post("/signup", authRateLimit, validateBody(signupSchema), async (request, response) => {
    const { email, password, role, displayName } = request.body as {
      email: string;
      password: string;
      role: "mentor" | "student";
      displayName: string;
    };
    const { data, error } = await publicClient.auth.signUp({
      email,
      password,
      options: { data: { role, display_name: displayName } }
    });
    if (error || !data.user) {
      return response.status(400).json({ error: { code: "AUTH_FAILED", message: "Unable to create account" } });
    }
    await repository.setProfileRole(data.user.id, role, displayName);
    return response.status(201).json({ userId: data.user.id });
  });

  router.post("/login", authRateLimit, validateBody(loginSchema), async (request, response) => {
    const { email, password } = request.body as { email: string; password: string };
    const { data, error } = await publicClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      return response.status(401).json({ error: { code: "AUTH_FAILED", message: "Invalid email or password" } });
    }
    const profile = await repository.getProfile(data.user.id);
    return response.json({
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      role: profile?.role ?? null
    });
  });

  router.get("/me", auth, async (request, response) => {
    if (!request.authUser) {
      return response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Authentication required" } });
    }
    const profile = await repository.getProfile(request.authUser.id);
    return response.json({ id: request.authUser.id, email: request.authUser.email, profile });
  });

  return router;
}
