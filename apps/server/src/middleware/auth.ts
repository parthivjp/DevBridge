import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify, errors } from "jose";
import type { ServerEnv } from "../config/env";

export type AuthenticatedUser = {
  id: string;
  email: string;
};

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

export function requireAuth(env: ServerEnv) {
  const jwks = env.SUPABASE_JWT_SECRET
    ? null
    : createRemoteJWKSet(new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`));

  return async function authMiddleware(request: Request, response: Response, next: NextFunction) {
    const authorization = request.header("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Authentication required" } });
    }

    try {
      const token = authorization.slice("Bearer ".length);
      let payload;
      if (jwks) {
        const verified = await jwtVerify(token, jwks, {
          issuer: `${env.SUPABASE_URL}/auth/v1`,
          audience: "authenticated"
        });
        payload = verified.payload;
      } else {
        const { jwtVerify: verifyWithSecret } = await import("jose");
        const verified = await verifyWithSecret(token, new TextEncoder().encode(env.SUPABASE_JWT_SECRET), {
          issuer: `${env.SUPABASE_URL}/auth/v1`,
          audience: "authenticated"
        });
        payload = verified.payload;
      }

      if (typeof payload.sub !== "string") {
        throw new errors.JWTInvalid("Missing subject");
      }
      request.authUser = {
        id: payload.sub,
        email: typeof payload.email === "string" ? payload.email : ""
      };
      return next();
    } catch {
      return response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Authentication required" } });
    }
  };
}
