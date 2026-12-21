import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ResetPasswordPage from "./page";

const { getSession, updateUser, signOut, replace } = vi.hoisted(() => ({
  getSession: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  replace: vi.fn()
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace })
}));

vi.mock("../../lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({
    auth: { getSession, updateUser, signOut }
  })
}));

describe("reset password", () => {
  beforeEach(() => {
    getSession.mockReset().mockResolvedValue({ data: { session: { user: { id: "test-user" } } }, error: null });
    updateUser.mockReset().mockResolvedValue({ error: null });
    signOut.mockReset().mockResolvedValue({ error: null });
    replace.mockReset();
  });

  it("updates the password, signs out, and returns to login", async () => {
    render(<ResetPasswordPage />);
    const newPassword = await screen.findByLabelText("New password");
    fireEvent.change(newPassword, { target: { value: "NewSecurePass123!" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "NewSecurePass123!" } });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));

    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ password: "NewSecurePass123!" }));
    expect(signOut).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith("/login?password_reset=success");
  });

  it("explains when a reset link does not establish a session", async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: null });
    render(<ResetPasswordPage />);

    expect(await screen.findByText(/invalid, expired, or already used/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Request a new reset link" })).toBeTruthy();
  });
});
