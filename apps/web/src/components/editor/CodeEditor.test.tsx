import { fireEvent, render, screen, act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { socketEvents } from "@devbridge/shared";
import type { Socket } from "socket.io-client";
import { CodeEditor } from "./CodeEditor";

vi.mock("@monaco-editor/react", async () => {
  const React = await import("react");
  return {
    default: function MockEditor({ value, onChange, onMount }: {
      value: string;
      onChange: (value: string) => void;
      onMount: (editor: { getAction: () => { run: () => Promise<void> } }) => void;
    }) {
      React.useEffect(() => {
        onMount({ getAction: () => ({ run: async () => undefined }) });
      }, [onMount]);
      return React.createElement("textarea", {
        "aria-label": "Shared code",
        value,
        onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value)
      });
    }
  };
});

type Listener = (payload?: unknown) => void;

function createSocket() {
  const listeners = new Map<string, Listener[]>();
  const client = {
    connected: true,
    on: vi.fn((event: string, listener: Listener) => {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
      return client;
    }),
    off: vi.fn((event: string, listener: Listener) => {
      listeners.set(event, (listeners.get(event) ?? []).filter((registered) => registered !== listener));
      return client;
    }),
    emit: vi.fn()
  };
  return {
    socket: client as unknown as Socket,
    trigger(event: string, payload?: unknown) {
      for (const listener of listeners.get(event) ?? []) listener(payload);
    }
  };
}

describe("CodeEditor", () => {
  it("shows sync and collaborator status and provides editor tools", async () => {
    const { socket, trigger } = createSocket();
    render(<CodeEditor socket={socket} sessionId="session-id" userId="current-user" initialLanguage="typescript" />);

    act(() => {
      trigger(socketEvents.syncState, {
        content: "print('hello')",
        language: "typescript",
        version: 1,
        senderId: null
      });
      trigger(socketEvents.peerStatus, { connected: true, userId: "other-user" });
    });

    expect(await screen.findByRole("textbox", { name: "Shared code" })).toBeTruthy();
    expect(screen.getByText("Synced")).toBeTruthy();
    expect(screen.getByText("Collaborator online")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Increase editor font size" }));
    expect(screen.getByLabelText("Editor font size").textContent).toBe("15px");

    fireEvent.click(screen.getByRole("button", { name: "Minimap" }));
    expect(screen.getByRole("button", { name: "Minimap" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Format" }));
    expect(await screen.findByText("Document formatted.")).toBeTruthy();
  });
});
