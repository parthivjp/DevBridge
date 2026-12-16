import { describe, expect, it } from "vitest";
import { loadEnv } from "../config/env";

describe("server environment", () => {
  it("validates configured keys without rejecting unrelated process variables", () => {
    expect(loadEnv({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_ANON_KEY: "a-valid-anon-key-long-enough",
      SUPABASE_SERVICE_ROLE_KEY: "a-valid-service-role-key-long-enough",
      WEB_ORIGIN: "http://localhost:3000",
      PORT: "4000",
      PATH: "platform value"
    }).PORT).toBe(4000);
  });

  it("names required variables that are missing", () => {
    expect(() => loadEnv({})).toThrow(/SUPABASE_URL/);
  });
});
