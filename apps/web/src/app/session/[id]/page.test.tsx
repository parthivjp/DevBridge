import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SessionPage from "./page";

const { getSession, getUser, from } = vi.hoisted(() => ({
  getSession: vi.fn(),
  getUser: vi.fn(),
  from: vi.fn()
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "00000000-0000-4000-8000-000000000001" }),
  useSearchParams: () => new URLSearchParams("invite=test-invite-token")
}));

vi.mock("../../../hooks/useSocket", () => ({
  useSocket: () => null
}));

vi.mock("../../../lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({
    auth: { getSession, getUser },
    from
  })
}));

describe("session invite entry", () => {
  beforeEach(() => {
    getSession.mockResolvedValue({
      data: { session: { access_token: "test-access-token" } },
      error: null
    });
    getUser.mockResolvedValue({
      data: { user: { id: "00000000-0000-4000-8000-000000000002" } },
      error: null
    });
    from.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { role: "student" }, error: null })
        })
      })
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("redeems the invite with POST before loading the joined session", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ session: { status: "scheduled", language: "typescript" } })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ session: { status: "scheduled", language: "typescript" } })
      });
    vi.stubGlobal("fetch", fetchMock);

    render(<SessionPage />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[0]?.[0]).toContain("/api/sessions/00000000-0000-4000-8000-000000000001/join?invite=test-invite-token");
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(expect.objectContaining({
      method: "POST",
      headers: { authorization: "Bearer test-access-token" }
    }));
    expect(await screen.findByText("Waiting for the mentor to start")).toBeTruthy();
  });
});
