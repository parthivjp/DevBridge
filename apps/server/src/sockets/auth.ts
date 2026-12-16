import { createRemoteJWKSet, jwtVerify } from "jose";
import type { ServerEnv } from "../config/env";

export type VerifiedSocketToken = {
  userId: string;
  expiresAt: number;
};

export async function verifySocketToken(env: ServerEnv, token: unknown): Promise<VerifiedSocketToken | null> {
  if (typeof token !== "string" || token.length === 0) return null;
  try {
    if (env.SUPABASE_JWT_SECRET) {
      const verified = await jwtVerify(
        token,
        new TextEncoder().encode(env.SUPABASE_JWT_SECRET),
        { issuer: `${env.SUPABASE_URL}/auth/v1`, audience: "authenticated" }
      );
      return typeof verified.payload.sub === "string" && typeof verified.payload.exp === "number"
        ? { userId: verified.payload.sub, expiresAt: verified.payload.exp * 1000 }
        : null;
    }
    const verified = await jwtVerify(
      token,
      createRemoteJWKSet(new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`)),
      { issuer: `${env.SUPABASE_URL}/auth/v1`, audience: "authenticated" }
    );
    return typeof verified.payload.sub === "string" && typeof verified.payload.exp === "number"
      ? { userId: verified.payload.sub, expiresAt: verified.payload.exp * 1000 }
      : null;
  } catch {
    return null;
  }
}
