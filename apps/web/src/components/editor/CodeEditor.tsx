"use client";

import { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import type { Socket } from "socket.io-client";

export function CodeEditor({ socket, sessionId, userId, initialLanguage = "typescript" }: {
  socket: Socket | null;
  sessionId: string;
  userId: string;
  initialLanguage?: "javascript" | "typescript" | "python" | "java" | "cpp" | "html" | "css" | "json";
}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [content, setContent] = useState("");
  const version = useRef(0);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!socket) return;
    socket.on("editor:sync-state", (state: { content: string; language: typeof language; version: number }) => {
      if (state.version >= version.current) {
        version.current = state.version;
        setContent(state.content);
        setLanguage(state.language);
      }
    });
    socket.on("editor:update", (state: { content: string; language: typeof language; version: number; senderId: string }) => {
      if (state.senderId !== userId && state.version > version.current) {
        version.current = state.version;
        setContent(state.content);
        setLanguage(state.language);
      }
    });
    socket.emit("editor:sync-request", { sessionId });
    return () => {
      socket.off("editor:sync-state");
      socket.off("editor:update");
    };
  }, [socket, sessionId, userId]);

  function change(next: string | undefined) {
    const value = next ?? "";
    setContent(value);
    if (!socket) return;
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(() => {
      version.current += 1;
      socket.emit("editor:update", { sessionId, content: value, language, version: version.current, senderId: userId });
    }, 150);
  }

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current);
  }, []);

  return (
    <section className="rounded-lg border border-zinc-800">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <h2 className="font-semibold">Code</h2>
        <select aria-label="Language" value={language} onChange={(event) => setLanguage(event.target.value as typeof language)} className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1">
          {["javascript", "typescript", "python", "java", "cpp", "html", "css", "json"].map((option) => <option key={option}>{option}</option>)}
        </select>
      </div>
      <div className="h-[480px]">
        <Editor height="480px" language={language} value={content} onChange={change} theme="vs-dark" options={{ minimap: { enabled: false }, fontSize: 14 }} />
      </div>
    </section>
  );
}
