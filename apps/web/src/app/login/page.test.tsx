import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LoginPage from "./page";

const { push, signInWithPassword } = vi.hoisted(() => ({
  push: vi.fn(),
  signInWithPassword: vi.fn()
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push })
}));

vi.mock("../../lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({ auth: { signInWithPassword } })
}));

describe("login confirmation feedback", () => {
  it("explains that an already-used confirmation link must be replaced", async () => {
    window.history.replaceState({}, "", "/login?confirmation=expired");
    render(<LoginPage />);

    expect((await screen.findByRole("alert")).textContent).toContain("expired or was already used");
    expect(screen.getByRole("link", { name: "Request a new confirmation email" }).getAttribute("href")).toBe("/signup");
  });

  it("confirms when a password reset completed", async () => {
    window.history.replaceState({}, "", "/login?password_reset=success");
    render(<LoginPage />);

    expect((await screen.findByRole("status")).textContent).toContain("Your password was updated");
  });

  it("shows the requested confirmation message and sends successful login to the role-aware dashboard", async () => {
    window.history.replaceState({}, "", "/login?confirmed=1");
    signInWithPassword.mockReset().mockResolvedValue({ data: { session: { access_token: "test-session" } }, error: null });
    push.mockReset();
    render(<LoginPage />);

    expect((await screen.findByRole("status")).textContent).toBe("Email confirmed. Please log in to continue.");
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "mentor@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "MentorPass123!" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"));
  });
});
