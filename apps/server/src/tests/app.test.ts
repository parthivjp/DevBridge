import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../utils/app";

describe("server health", () => {
  it("returns health without credentials", async () => {
    const app = createApp({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_ANON_KEY: "abcdefghijklmnopqrst",
      SUPABASE_SERVICE_ROLE_KEY: "abcdefghijklmnopqrst",
      WEB_ORIGIN: "http://localhost:3000",
      PORT: 4000
    });
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});
