import type { NextFunction, Request, Response } from "express";
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ServerEnv } from "../../config/env";
import type { SessionRecord } from "./repository";

const { mentorId, findById, replaceInviteToken, sessionRecord } = vi.hoisted(() => ({
  mentorId: "00000000-0000-4000-8000-000000000001",
  findById: vi.fn(),
  replaceInviteToken: vi.fn(),
  sessionRecord: {
    id: "00000000-0000-4000-8000-000000000002",
    mentor_id: "00000000-0000-4000-8000-000000000001",
    student_id: null,
    title: "Python basics",
    language: "python",
    status: "scheduled",
    invite_token_hash: "old-hash",
    created_at: "2026-12-21T00:00:00.000Z",
    started_at: null,
    ended_at: null,
    expires_at: "2026-12-22T00:00:00.000Z"
  }
}));

vi.mock("../../config/supabase", () => ({
  createSupabaseAdmin: () => ({})
}));

vi.mock("../../middleware/auth", () => ({
  requireAuth: () => (req: Request, _res: Response, next: NextFunction) => {
    req.authUser = { id: req.header("x-test-user") ?? mentorId, email: "test@example.com" };
    next();
  }
}));

vi.mock("./repository", () => ({
  SessionRepository: class {
    findById = findById;
    replaceInviteToken = replaceInviteToken;
  }
}));

import { createSessionRouter } from "./routes";

const env: ServerEnv = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key-abcdefghijkl",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key-abcdefghijkl",
  WEB_ORIGIN: "http://localhost:3000",
  PORT: 4000
};

function createTestApp() {
  const app = express();
  app.use("/api/sessions", express.json(), createSessionRouter(env));
  return app;
}

describe("POST /:id/invite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findById.mockResolvedValue({ ...sessionRecord });
    replaceInviteToken.mockImplementation(async (
      _id: string,
      _mentorId: string,
      hash: string,
      expiresAt: string
    ) => ({ ...sessionRecord, invite_token_hash: hash, expires_at: expiresAt } as SessionRecord));
  });

  it("creates a fresh invite token without exposing its stored hash", async () => {
    const response = await request(createTestApp())
      .post(`/api/sessions/${sessionRecord.id}/invite`)
      .set("x-test-user", mentorId);

    expect(response.status).toBe(200);
    expect(response.body.inviteToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(response.body.session.invite_token_hash).toBeUndefined();
    expect(replaceInviteToken).toHaveBeenCalledWith(
      sessionRecord.id,
      mentorId,
      expect.stringMatching(/^[a-f0-9]{64}$/),
      expect.any(String)
    );
  });

  it("rejects a user who is not the session mentor", async () => {
    const response = await request(createTestApp())
      .post(`/api/sessions/${sessionRecord.id}/invite`)
      .set("x-test-user", "00000000-0000-4000-8000-000000000003");

    expect(response.status).toBe(403);
    expect(replaceInviteToken).not.toHaveBeenCalled();
  });

  it("does not issue another invite after a student has joined", async () => {
    findById.mockResolvedValue({ ...sessionRecord, student_id: "00000000-0000-4000-8000-000000000004" });

    const response = await request(createTestApp())
      .post(`/api/sessions/${sessionRecord.id}/invite`)
      .set("x-test-user", mentorId);

    expect(response.status).toBe(409);
    expect(replaceInviteToken).not.toHaveBeenCalled();
  });
});
