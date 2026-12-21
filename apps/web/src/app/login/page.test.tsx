import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LoginPage from "./page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() })
}));

vi.mock("../../lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({ auth: { signInWithPassword: vi.fn() } })
}));

describe("login confirmation feedback", () => {
  it("explains that an already-used confirmation link must be replaced", async () => {
    window.history.replaceState({}, "", "/login?confirmation=expired");
    render(<LoginPage />);

    expect((await screen.findByRole("alert")).textContent).toContain("expired or was already used");
  });

  it("confirms when a password reset completed", async () => {
    window.history.replaceState({}, "", "/login?password_reset=success");
    render(<LoginPage />);

    expect((await screen.findByRole("status")).textContent).toContain("Your password was updated");
  });
});
