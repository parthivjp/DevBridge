import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SignupPage from "./page";

const { signUp, resend } = vi.hoisted(() => ({ signUp: vi.fn(), resend: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() })
}));

vi.mock("../../lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({ auth: { signUp, resend } })
}));

describe("signup role selection", () => {
  beforeEach(() => {
    signUp.mockReset();
    resend.mockReset();
    signUp.mockResolvedValue({
      data: { user: { id: "00000000-0000-4000-8000-000000000001" }, session: { access_token: "test-token" } },
      error: null
    });
    resend.mockResolvedValue({ data: { user: null }, error: null });
  });

  it("sends the selected mentor role to Supabase signup metadata", async () => {
    render(<SignupPage />);
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Demo Mentor" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "mentor@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "MentorPass123!" } });
    fireEvent.click(screen.getByRole("radio", { name: "mentor" }));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(signUp).toHaveBeenCalled());
    expect(signUp).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({
        data: { role: "mentor", display_name: "Demo Mentor" },
        emailRedirectTo: expect.stringContaining("/auth/callback")
      })
    }));
  });

  it("offers a confirmation resend and redirects it back to login", async () => {
    signUp.mockResolvedValue({
      data: { user: { id: "00000000-0000-4000-8000-000000000002" }, session: null },
      error: null
    });

    render(<SignupPage />);
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Demo Student" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "StudentPass123!" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText(/If this address is eligible for signup/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Resend confirmation email" }));

    await waitFor(() => expect(resend).toHaveBeenCalledWith(expect.objectContaining({
      type: "signup",
      email: "student@example.com",
      options: { emailRedirectTo: expect.stringContaining("/auth/callback") }
    })));
    expect(screen.getByRole("button", { name: /Resend available in 60s/ })).toHaveProperty("disabled", true);
  });

  it("explains confirmation delivery errors and keeps a resend option available", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    signUp.mockResolvedValue({
      data: { user: { id: "00000000-0000-4000-8000-000000000003" }, session: null },
      error: { code: "unexpected_failure", message: "Error sending confirmation email", status: 500 }
    });

    render(<SignupPage />);
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Demo Student" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "StudentPass123!" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect((await screen.findByRole("alert")).textContent).toContain("couldn't send the confirmation email");
    expect(screen.getByRole("button", { name: "Resend confirmation email" })).toBeTruthy();
    expect(consoleError).toHaveBeenCalledWith("[auth:signup] Supabase Auth request failed", expect.objectContaining({
      code: "unexpected_failure",
      status: 500,
      message: "Error sending confirmation email"
    }));
    consoleError.mockRestore();
  });

  it("does not claim signup succeeded when Supabase returns an empty identity list", async () => {
    signUp.mockResolvedValue({
      data: { user: { id: "00000000-0000-4000-8000-000000000004", identities: [] }, session: null },
      error: null
    });

    render(<SignupPage />);
    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Demo Student" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "StudentPass123!" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect((await screen.findByRole("status")).textContent).toContain("If this address has a pending signup");
    expect(screen.getByRole("button", { name: "Resend confirmation email" })).toBeTruthy();
  });
});
