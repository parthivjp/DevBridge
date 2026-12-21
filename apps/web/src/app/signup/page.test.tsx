import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SignupPage from "./page";

const { signUp } = vi.hoisted(() => ({ signUp: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() })
}));

vi.mock("../../lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({ auth: { signUp } })
}));

describe("signup role selection", () => {
  beforeEach(() => {
    signUp.mockReset();
    signUp.mockResolvedValue({
      data: { user: { id: "00000000-0000-4000-8000-000000000001" }, session: { access_token: "test-token" } },
      error: null
    });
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
        emailRedirectTo: expect.stringContaining("/login")
      })
    }));
  });
});
