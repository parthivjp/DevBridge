import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./navigation";

describe("safeReturnPath", () => {
  it("preserves same-origin invitation routes and their query strings", () => {
    expect(safeReturnPath("/session/abc?invite=secret", "http://localhost:3000"))
      .toBe("/session/abc?invite=secret");
  });

  it("rejects external and protocol-relative redirect targets", () => {
    expect(safeReturnPath("https://example.com", "http://localhost:3000")).toBeNull();
    expect(safeReturnPath("//example.com", "http://localhost:3000")).toBeNull();
  });
});
