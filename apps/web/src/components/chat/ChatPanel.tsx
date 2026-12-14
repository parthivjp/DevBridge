"use client";

import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";

type ChatItem = { id: string; sender_id: string | null; type: "user" | "system"; content: string; created_at: string };

export function ChatPanel({ socket, sessionId }: { socket: Socket | null; sessionId: string }) {
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [content, setContent] = useState("");

  useEffect(() => {
    if (!socket) return;
    socket.on("chat:history", (payload: { messages: ChatItem[] }) => setMessages(payload.messages));
    socket.on("chat:message", (message: ChatItem) => setMessages((current) => [...current, message]));
    socket.on("chat:system", (message: ChatItem) => setMessages((current) => [...current, message]));
    return () => {
      socket.off("chat:history");
      socket.off("chat:message");
      socket.off("chat:system");
    };
  }, [socket]);

  function send() {
    const trimmed = content.trim();
    if (!socket || trimmed.length === 0 || trimmed.length > 2000) return;
    socket.emit("chat:message", { sessionId, content: trimmed });
    setContent("");
  }

  return (
    <section className="flex h-96 flex-col rounded-lg border border-zinc-800">
      <h2 className="border-b border-zinc-800 px-4 py-3 font-semibold">Chat</h2>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {messages.map((message) => (
          <p key={message.id} className={message.type === "system" ? "text-sm italic text-zinc-500" : "rounded bg-zinc-800 px-3 py-2"}>
            {message.content}
          </p>
        ))}
      </div>
      <div className="border-t border-zinc-800 p-3">
        <div className="flex gap-2">
          <input
            aria-label="Chat message"
            className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-950 px-3 py-2"
            value={content}
            maxLength={2001}
            onChange={(event) => setContent(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") send(); }}
          />
          <button disabled={!content.trim() || content.length > 2000} onClick={send} className="rounded bg-cyan-400 px-4 font-semibold text-zinc-950 disabled:opacity-40">Send</button>
        </div>
        <p className="mt-1 text-right text-xs text-zinc-500">{content.length}/2000</p>
      </div>
    </section>
  );
}
