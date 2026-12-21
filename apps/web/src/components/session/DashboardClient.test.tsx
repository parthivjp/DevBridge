import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardClient } from "./DashboardClient";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("../../lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({
    auth: {
      getSession
    }
  })
}));

describe("role-based dashboards", () => {
  beforeEach(() => {
    getSession.mockResolvedValue({ data: { session: null }, error: null });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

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
    expect(await screen.findByText(/No session appears here until you join/)).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/session has expired/)).toBeTruthy());
  });

  it("can generate a fresh invite link for an existing unassigned session", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sessions: [{
            id: "00000000-0000-4000-8000-000000000001",
            title: "Python Basics",
            language: "python",
            status: "scheduled",
            student_id: null,
            expires_at: "2026-12-22T00:00:00.000Z"
          }]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          inviteToken: "fresh-token",
          session: { expires_at: "2026-12-22T12:00:00.000Z" }
        })
      });
    vi.stubGlobal("fetch", fetchMock);
    getSession.mockResolvedValue({ data: { session: { access_token: "access-token" } }, error: null });

    render(<DashboardClient role="mentor" displayName="Morgan" />);
    fireEvent.click(await screen.findByRole("button", { name: "Generate invite link" }));

    const invite = await screen.findByLabelText("Invite link for Python Basics") as HTMLInputElement;
    expect(invite.value).toContain("/session/00000000-0000-4000-8000-000000000001?invite=fresh-token");
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining("/api/sessions/00000000-0000-4000-8000-000000000001/invite"),
      expect.objectContaining({ method: "POST" })
    );
    expect(await screen.findByRole("button", { name: "Copy invite" })).toBeTruthy();
  });
});
