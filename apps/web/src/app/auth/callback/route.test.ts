import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const { exchangeCodeForSession, verifyOtp } = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  verifyOtp: vi.fn()
}));

vi.mock("../../../lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { exchangeCodeForSession, verifyOtp }
  })
}));

describe("confirmation callback", () => {
  beforeEach(() => {
    exchangeCodeForSession.mockReset().mockResolvedValue({ error: null });
    verifyOtp.mockReset().mockResolvedValue({ error: null });
  });

  it("exchanges the confirmation code and redirects to the dashboard", async () => {
    const request = new NextRequest("https://dev-bridge-six.vercel.app/auth/callback?code=one-time-code");

    const response = await GET(request);

    expect(exchangeCodeForSession).toHaveBeenCalledWith("one-time-code");
    expect(response.headers.get("location")).toBe("https://dev-bridge-six.vercel.app/dashboard");
  });

  it("verifies token hashes and reports expired links without echoing provider details", async () => {
    verifyOtp.mockResolvedValue({
      error: { code: "otp_expired", status: 400, message: "Email link is invalid or has expired" }
    });
    const request = new NextRequest("https://dev-bridge-six.vercel.app/auth/callback?token_hash=one-time-token&type=signup");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await GET(request);

    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "one-time-token", type: "signup" });
    expect(response.headers.get("location")).toBe("https://dev-bridge-six.vercel.app/login?confirmation=expired");
    expect(consoleError).toHaveBeenCalledWith("[auth:confirmation] Supabase confirmation failed", expect.objectContaining({
      code: "otp_expired",
      status: 400,
      message: "Email link is invalid or has expired"
    }));
    consoleError.mockRestore();
  });

  it("shows a clear expired-link result when Supabase reports a missing one-time token", async () => {
    const request = new NextRequest(
      "https://dev-bridge-six.vercel.app/auth/callback?error_code=otp_expired&error_description=One-time+token+not+found"
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://dev-bridge-six.vercel.app/login?confirmation=expired");
  });
});
