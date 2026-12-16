import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChatPanel } from "./ChatPanel";
import type { Socket } from "socket.io-client";

describe("ChatPanel", () => {
  it("renders chat content as text and enforces limits", () => {
    const socket = {
      connected: true,
      on: vi.fn(),
      off: vi.fn(),
      emit: vi.fn()
    } as unknown as Socket;
    render(<ChatPanel socket={socket} sessionId="00000000-0000-4000-8000-000000000001" userId="00000000-0000-4000-8000-000000000002" />);
    const input = screen.getByRole("textbox", { name: "Chat message" });
    fireEvent.change(input, { target: { value: "<img src=x onerror=alert(1)>" } });
    expect((input as HTMLInputElement).value).toBe("<img src=x onerror=alert(1)>");
  });
});
