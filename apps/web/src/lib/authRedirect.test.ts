import { describe, expect, it } from "vitest";
import { getAuthCallbackUrl } from "./authRedirect";

describe("getAuthCallbackUrl", () => {
  it("uses the configured production site and preserves the safe destination", () => {
    expect(getAuthCallbackUrl(
      "/session/abc?invite=token",
      "http://localhost:3000",
      "https://dev-bridge-six.vercel.app"
    )).toBe("https://dev-bridge-six.vercel.app/auth/callback?next=%2Fsession%2Fabc%3Finvite%3Dtoken");
  });

  it("uses the current origin for local development when no site URL is configured", () => {
    expect(getAuthCallbackUrl(null, "http://localhost:3000", "")).toBe("http://localhost:3000/auth/callback");
  });
});
