import { describe, expect, it } from "vitest";
import { signupSchema } from "@devbridge/shared";

describe("signup validation", () => {
  it("accepts normal names and strong passwords", () => {
    expect(signupSchema.safeParse({
      displayName: "Demo Mentor",
      email: "mentor@example.com",
      password: "MentorPass123!",
      role: "mentor"
    }).success).toBe(true);
  });

  it("rejects control characters in names", () => {
    expect(signupSchema.safeParse({
      displayName: "Demo\nMentor",
      email: "mentor@example.com",
      password: "MentorPass123!",
      role: "mentor"
    }).success).toBe(false);
  });
});
