"use client";

import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { socketEvents } from "@devbridge/shared";

type ChatItem = { id: string; sender_id: string | null; type: "user" | "system"; content: string; created_at: string };

export function ChatPanel({ socket, sessionId, userId }: { socket: Socket | null; sessionId: string; userId: string }) {
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [content, setContent] = useState("");
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const pendingContent = useRef("");

  useEffect(() => {
    if (!socket) return;
    setMessages([]);
    setContent("");
    setError("");
    setSending(false);
    pendingContent.current = "";
    const addMessage = (message: ChatItem) => setMessages((current) => (
      current.some((item) => item.id === message.id) ? current : [...current, message]
    ));
    const onHistory = (payload: { messages: ChatItem[] }) => {
      setMessages((current) => {
        const byId = new Map(payload.messages.map((message) => [message.id, message]));
        current.forEach((message) => byId.set(message.id, message));
        return [...byId.values()].sort((left, right) => left.created_at.localeCompare(right.created_at));
      });
      if (pendingContent.current && payload.messages.some((message) =>
        message.sender_id === userId && message.content === pendingContent.current
      )) {
        pendingContent.current = "";
        setContent("");
        setSending(false);
      }
    };
    const onMessage = (message: ChatItem) => {
      addMessage(message);
      if (message.sender_id === userId && message.content === pendingContent.current) {
        pendingContent.current = "";
        setContent("");
        setSending(false);
        setError("");
      }
    };
    const onSystem = (message: ChatItem) => addMessage(message);
    const onConnect = () => setConnected(true);
    const onDisconnect = () => {
      setConnected(false);
      setSending(false);
    };
    const onError = (payload: { message?: string }) => {
      setError(payload.message ?? "Unable to send the chat message.");
      setSending(false);
    };
    setConnected(socket.connected);
    socket.on(socketEvents.chatHistory, onHistory);
    socket.on(socketEvents.chatMessage, onMessage);
    socket.on(socketEvents.systemMessage, onSystem);
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on(socketEvents.error, onError);
    return () => {
      socket.off(socketEvents.chatHistory, onHistory);
      socket.off(socketEvents.chatMessage, onMessage);
      socket.off(socketEvents.systemMessage, onSystem);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off(socketEvents.error, onError);
    };
  }, [socket, sessionId, userId]);

  function send() {
    const trimmed = content.trim();
    if (!socket || !connected || sending || trimmed.length === 0 || trimmed.length > 2000) return;
    pendingContent.current = trimmed;
    setSending(true);
    setError("");
    socket.emit(socketEvents.chatMessage, { sessionId, content: trimmed });
  }

  return (
    <section className="flex h-96 flex-col rounded-lg border border-zinc-800">
      <h2 className="border-b border-zinc-800 px-4 py-3 font-semibold">Chat</h2>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {messages.map((message) => (
          <p key={message.id} className={message.type === "system" ? "text-sm italic text-zinc-500" : "rounded bg-zinc-800 px-3 py-2"}>
            {message.type === "user" && <span className="mr-2 text-xs text-cyan-300">{message.sender_id === userId ? "You" : "Participant"}</span>}
            {message.content}
          </p>
        ))}
      </div>
      <div className="border-t border-zinc-800 p-3">
        {!connected && <p className="mb-2 text-xs text-amber-400">Reconnecting to session chat...</p>}
        {error && <p role="alert" className="mb-2 text-xs text-red-400">{error}</p>}
        <div className="flex gap-2">
          <input
            aria-label="Chat message"
            className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-950 px-3 py-2"
            value={content}
            maxLength={2001}
            disabled={!connected || sending}
            onChange={(event) => setContent(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") send(); }}
          />
          <button disabled={!connected || sending || !content.trim() || content.length > 2000} onClick={send} className="rounded bg-cyan-400 px-4 font-semibold text-zinc-950 disabled:opacity-40">{sending ? "Sending..." : "Send"}</button>
        </div>
        <p className="mt-1 text-right text-xs text-zinc-500">{content.length}/2000</p>
      </div>
    </section>
  );
}
