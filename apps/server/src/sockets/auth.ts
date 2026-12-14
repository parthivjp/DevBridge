import { createRemoteJWKSet, jwtVerify } from "jose";
import type { ServerEnv } from "../config/env";

export async function verifySocketToken(env: ServerEnv, token: unknown): Promise<string | null> {
  if (typeof token !== "string" || token.length === 0) return null;
  try {
    if (env.SUPABASE_JWT_SECRET) {
      const verified = await jwtVerify(
        token,
        new TextEncoder().encode(env.SUPABASE_JWT_SECRET),
        { issuer: `${env.SUPABASE_URL}/auth/v1`, audience: "authenticated" }
      );
      return typeof verified.payload.sub === "string" ? verified.payload.sub : null;
    }
    const verified = await jwtVerify(
      token,
      createRemoteJWKSet(new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`)),
      { issuer: `${env.SUPABASE_URL}/auth/v1`, audience: "authenticated" }
    );
    return typeof verified.payload.sub === "string" ? verified.payload.sub : null;
  } catch {
    return null;
  }
}
