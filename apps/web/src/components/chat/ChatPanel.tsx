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
    <section className="glass-panel flex min-h-[400px] max-h-[620px] flex-col overflow-hidden rounded-3xl">
      <header className="flex items-center justify-between border-b border-white/[0.07] px-4 py-4 sm:px-5">
        <div>
          <p className="eyebrow !text-[10px]">Session chat</p>
          <h2 className="mt-1 font-semibold">Conversation</h2>
        </div>
        <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] ${connected ? "border-emerald-300/15 bg-emerald-300/[0.05] text-emerald-200" : "border-amber-300/15 bg-amber-300/[0.05] text-amber-200"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-emerald-300" : "animate-pulse bg-amber-300"}`} />
          {connected ? "Live" : "Reconnecting"}
        </span>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
        {messages.length === 0 && <p className="py-5 text-center text-xs text-slate-600">Say hello and start the conversation.</p>}
        {messages.map((message) => (
          message.type === "system" ? (
            <p key={message.id} className="py-1 text-center text-[11px] italic text-slate-600">{message.content}</p>
          ) : (
            <div key={message.id} className={`flex ${message.sender_id === userId ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-5 ${message.sender_id === userId ? "rounded-br-md border border-cyan-300/10 bg-cyan-300/[0.09] text-cyan-50" : "rounded-bl-md border border-white/[0.06] bg-slate-800/65 text-slate-200"}`}>
                <p className={`mb-1 text-[10px] font-semibold ${message.sender_id === userId ? "text-cyan-200/70" : "text-slate-500"}`}>{message.sender_id === userId ? "You" : "Participant"}</p>
                <p className="break-words">{message.content}</p>
              </div>
            </div>
          )
        ))}
      </div>
      <div className="border-t border-white/[0.07] bg-slate-950/25 p-3 sm:p-4">
        {!connected && <p className="mb-2 text-xs text-amber-300">Reconnecting to session chat...</p>}
        {error && <p role="alert" className="mb-2 text-xs text-rose-300">{error}</p>}
        <div className="flex gap-2">
          <input
            aria-label="Chat message"
            className="input-field min-w-0 flex-1 !py-2.5 text-sm"
            value={content}
            maxLength={2001}
            disabled={!connected || sending}
            onChange={(event) => setContent(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") send(); }}
          />
          <button disabled={!connected || sending || !content.trim() || content.length > 2000} onClick={send} className="button-primary !rounded-xl !px-4 !py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-40">{sending ? "Sending..." : "Send"}</button>
        </div>
        <p className="mt-1.5 text-right text-[10px] text-slate-600">{content.length}/2000</p>
      </div>
    </section>
  );
}
