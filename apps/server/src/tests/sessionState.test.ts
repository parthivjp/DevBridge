import { describe, expect, it } from "vitest";
import { transitionSessionStatus } from "../modules/sessions/state";

describe("session state machine", () => {
  it("moves scheduled to active", () => {
    expect(transitionSessionStatus("scheduled", "start")).toBe("active");
  });

  it("makes ending twice idempotent", () => {
    expect(transitionSessionStatus("active", "end")).toBe("ended");
    expect(transitionSessionStatus("ended", "end")).toBe("ended");
  });

  it("does not start an ended session", () => {
    expect(transitionSessionStatus("ended", "start")).toBeNull();
  });

  it("rejects ending a session that has not started", () => {
    expect(transitionSessionStatus("scheduled", "end")).toBeNull();
  });
});
