import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ForgotPasswordPage from "./page";

const { resetPasswordForEmail } = vi.hoisted(() => ({ resetPasswordForEmail: vi.fn() }));

vi.mock("../../lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({ auth: { resetPasswordForEmail } })
}));

describe("forgot password", () => {
  beforeEach(() => {
    resetPasswordForEmail.mockReset().mockResolvedValue({ error: null });
  });

  it("requests a recovery link through the production callback without revealing account existence", async () => {
    render(<ForgotPasswordPage />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "learner@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    await waitFor(() => expect(resetPasswordForEmail).toHaveBeenCalledWith(
      "learner@example.com",
      { redirectTo: expect.stringContaining("/auth/callback?next=%2Freset-password") }
    ));
    expect((await screen.findByRole("status")).textContent).toContain("If an account is eligible");
  });
});
