import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DashboardClient } from "./DashboardClient";

vi.mock("../../lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null })
    }
  })
}));

describe("role-based dashboards", () => {
  it("shows session creation only to mentors", async () => {
    render(<DashboardClient role="mentor" displayName="Morgan" />);
    expect(screen.getByRole("heading", { name: "Mentor dashboard" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create session" })).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/session has expired/)).toBeTruthy());
  });

  it("shows the student dashboard and never offers session creation", async () => {
    render(<DashboardClient role="student" displayName="Taylor" />);
    expect(screen.getByRole("heading", { name: "Student dashboard" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create session" })).toBeNull();
    expect(screen.getByText(/invite link shared by your mentor/)).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/session has expired/)).toBeTruthy());
  });
});
