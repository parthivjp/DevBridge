"use client";

import { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import type { Socket } from "socket.io-client";
import { socketEvents } from "@devbridge/shared";

export function CodeEditor({ socket, sessionId, userId, initialLanguage = "typescript" }: {
  socket: Socket | null;
  sessionId: string;
  userId: string;
  initialLanguage?: "javascript" | "typescript" | "python" | "java" | "cpp" | "html" | "css" | "json";
}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [content, setContent] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const version = useRef(0);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ content: string; language: typeof language } | null>(null);

  useEffect(() => {
    if (!socket) return;
    const requestSync = () => socket.emit(socketEvents.syncRequest, { sessionId });
    const onSyncState = (state: { content: string; language: typeof language; version: number; senderId: string | null }) => {
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = null;
      version.current = state.version;
      const unsent = pending.current;
      if (unsent && (unsent.content !== state.content || unsent.language !== state.language)) {
        setContent(unsent.content);
        setLanguage(unsent.language);
        socket.emit(socketEvents.editorUpdate, {
          sessionId,
          ...unsent,
          version: version.current + 1,
          senderId: userId
        });
      } else {
        pending.current = null;
        setContent(state.content);
        setLanguage(state.language);
      }
      setReady(true);
    };
    const onUpdate = (state: { content: string; language: typeof language; version: number; senderId: string }) => {
      if (state.version <= version.current) return;
      version.current = state.version;
      if (state.senderId === userId) {
        if (pending.current?.content === state.content && pending.current.language === state.language) {
          pending.current = null;
          if (timeout.current) clearTimeout(timeout.current);
          timeout.current = null;
        }
        return;
      }
      pending.current = null;
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = null;
      setContent(state.content);
      setLanguage(state.language);
    };
    const onDisconnect = () => {
      setReady(false);
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = null;
    };
    socket.on(socketEvents.syncState, onSyncState);
    socket.on(socketEvents.editorUpdate, onUpdate);
    socket.on(socketEvents.sessionJoined, requestSync);
    socket.on("disconnect", onDisconnect);
    if (socket.connected) requestSync();
    return () => {
      socket.off(socketEvents.syncState, onSyncState);
      socket.off(socketEvents.editorUpdate, onUpdate);
      socket.off(socketEvents.sessionJoined, requestSync);
      socket.off("disconnect", onDisconnect);
      if (timeout.current) clearTimeout(timeout.current);
      if (pending.current && socket.connected) {
        socket.emit(socketEvents.editorUpdate, {
          sessionId,
          ...pending.current,
          version: version.current + 1,
          senderId: userId
        });
      }
    };
  }, [socket, sessionId, userId]);

  function scheduleUpdate(value: string, nextLanguage: typeof language) {
    if (value.length > 200 * 1024) {
      setError("Code is too large to share. The maximum size is 200 KB.");
      return;
    }
    setError("");
    setContent(value);
    pending.current = { content: value, language: nextLanguage };
    if (!socket) return;
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(() => {
      if (socket.connected && pending.current) {
        socket.emit(socketEvents.editorUpdate, {
          sessionId,
          ...pending.current,
          version: version.current + 1,
          senderId: userId
        });
      }
      timeout.current = null;
    }, 150);
  }

  function change(next: string | undefined) {
    const value = next ?? "";
    scheduleUpdate(value, language);
  }

  function changeLanguage(next: typeof language) {
    setLanguage(next);
    scheduleUpdate(content, next);
  }

  return (
    <section className="rounded-lg border border-zinc-800">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <h2 className="font-semibold">Code</h2>
        <select aria-label="Language" value={language} disabled={!ready} onChange={(event) => changeLanguage(event.target.value as typeof language)} className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1">
          {["javascript", "typescript", "python", "java", "cpp", "html", "css", "json"].map((option) => <option key={option}>{option}</option>)}
        </select>
      </div>
      {error && <p role="alert" className="px-4 pt-2 text-sm text-red-400">{error}</p>}
      <div className="h-[480px]">
        {ready
          ? <Editor height="480px" language={language} value={content} onChange={change} theme="vs-dark" options={{ minimap: { enabled: false }, fontSize: 14 }} />
          : <p className="p-4 text-sm text-zinc-400">Connecting to the shared editor...</p>}
      </div>
    </section>
  );
}
