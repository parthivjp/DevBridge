import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const { exchangeCodeForSession, verifyOtp, signOut, cookieStore } = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  verifyOtp: vi.fn(),
  signOut: vi.fn(),
  cookieStore: {
    getAll: vi.fn(),
    set: vi.fn()
  }
}));

vi.mock("../../../lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { exchangeCodeForSession, verifyOtp, signOut }
  })
}));

vi.mock("next/headers", () => ({
  cookies: async () => cookieStore
}));

describe("confirmation callback", () => {
  beforeEach(() => {
    exchangeCodeForSession.mockReset().mockResolvedValue({ error: null });
    verifyOtp.mockReset().mockResolvedValue({ error: null });
    signOut.mockReset().mockResolvedValue({ error: null });
    cookieStore.getAll.mockReset().mockReturnValue([
      { name: "sb-project-auth-token" },
      { name: "sb-project-auth-token.0" },
      { name: "theme" }
    ]);
    cookieStore.set.mockReset();
  });

  it("exchanges the confirmation code, signs out locally, clears auth cookies, and redirects to login", async () => {
    const request = new NextRequest("https://dev-bridge-six.vercel.app/auth/callback?code=one-time-code");

    const response = await GET(request);

    expect(exchangeCodeForSession).toHaveBeenCalledWith("one-time-code");
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(cookieStore.set).toHaveBeenCalledWith("sb-project-auth-token", "", { path: "/", maxAge: 0 });
    expect(cookieStore.set).toHaveBeenCalledWith("sb-project-auth-token.0", "", { path: "/", maxAge: 0 });
    expect(cookieStore.set).not.toHaveBeenCalledWith("theme", expect.anything(), expect.anything());
    expect(response.headers.get("location")).toBe("https://dev-bridge-six.vercel.app/login?confirmed=1");
  });

  it("keeps the recovery session for password reset instead of signing it out", async () => {
    const request = new NextRequest("https://dev-bridge-six.vercel.app/auth/callback?code=recovery-code&next=%2Freset-password");

    const response = await GET(request);

    expect(response.headers.get("location")).toBe("https://dev-bridge-six.vercel.app/reset-password");
    expect(signOut).not.toHaveBeenCalled();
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
