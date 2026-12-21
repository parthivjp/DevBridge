"use client";

import { useEffect, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import type { Socket } from "socket.io-client";
import { socketEvents } from "@devbridge/shared";

const languages = ["javascript", "typescript", "python", "java", "cpp", "html", "css", "json"] as const;
type EditorLanguage = typeof languages[number];
const formattableLanguages: readonly EditorLanguage[] = ["javascript", "typescript", "html", "css", "json"];

export function CodeEditor({ socket, sessionId, userId, initialLanguage = "typescript" }: {
  socket: Socket | null;
  sessionId: string;
  userId: string;
  initialLanguage?: EditorLanguage;
}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [content, setContent] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [toolMessage, setToolMessage] = useState("");
  const [connected, setConnected] = useState(socket?.connected ?? false);
  const [peerConnected, setPeerConnected] = useState(false);
  const [saveState, setSaveState] = useState<"synced" | "saving" | "syncing" | "offline">("syncing");
  const [fontSize, setFontSize] = useState(14);
  const [minimapEnabled, setMinimapEnabled] = useState(false);
  const [wordWrap, setWordWrap] = useState(true);
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const version = useRef(0);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ content: string; language: EditorLanguage } | null>(null);

  const onMount: OnMount = (editor) => {
    editorRef.current = editor;
  };

  useEffect(() => {
    if (!socket) {
      setConnected(false);
      setSaveState("offline");
      return;
    }
    setConnected(socket.connected);
    const requestSync = () => socket.emit(socketEvents.syncRequest, { sessionId });
    const onConnect = () => {
      setConnected(true);
      setPeerConnected(false);
      setReady(false);
      setSaveState("syncing");
    };
    const onSyncState = (state: { content: string; language: EditorLanguage; version: number; senderId: string | null }) => {
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = null;
      version.current = state.version;
      const unsent = pending.current;
      if (unsent && (unsent.content !== state.content || unsent.language !== state.language)) {
        setContent(unsent.content);
        setLanguage(unsent.language);
        setSaveState("saving");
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
        setSaveState("synced");
      }
      setReady(true);
    };
    const onUpdate = (state: { content: string; language: EditorLanguage; version: number; senderId: string }) => {
      if (state.version <= version.current) return;
      version.current = state.version;
      if (state.senderId === userId) {
        if (pending.current?.content === state.content && pending.current.language === state.language) {
          pending.current = null;
          if (timeout.current) clearTimeout(timeout.current);
          timeout.current = null;
          setSaveState("synced");
        }
        return;
      }
      pending.current = null;
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = null;
      setContent(state.content);
      setLanguage(state.language);
      setSaveState("synced");
    };
    const onPeerStatus = (state: { connected: boolean; userId: string | null }) => {
      if (state.userId !== userId) setPeerConnected(state.connected);
    };
    const onDisconnect = () => {
      setConnected(false);
      setPeerConnected(false);
      setReady(false);
      setSaveState("offline");
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = null;
    };
    socket.on("connect", onConnect);
    socket.on(socketEvents.syncState, onSyncState);
    socket.on(socketEvents.editorUpdate, onUpdate);
    socket.on(socketEvents.peerStatus, onPeerStatus);
    socket.on(socketEvents.sessionJoined, requestSync);
    socket.on("disconnect", onDisconnect);
    if (socket.connected) requestSync();
    return () => {
      socket.off(socketEvents.syncState, onSyncState);
      socket.off(socketEvents.editorUpdate, onUpdate);
      socket.off(socketEvents.peerStatus, onPeerStatus);
      socket.off(socketEvents.sessionJoined, requestSync);
      socket.off("connect", onConnect);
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

  function scheduleUpdate(value: string, nextLanguage: EditorLanguage) {
    if (value.length > 200 * 1024) {
      setError("Code is too large to share. The maximum size is 200 KB.");
      return;
    }
    setError("");
    setToolMessage("");
    setContent(value);
    setSaveState("saving");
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

  function changeLanguage(next: EditorLanguage) {
    setLanguage(next);
    scheduleUpdate(content, next);
  }

  async function formatDocument() {
    try {
      if (!formattableLanguages.includes(language)) {
        setToolMessage(`Formatting is unavailable for ${language} in the browser editor.`);
        return;
      }
      const action = editorRef.current?.getAction("editor.action.formatDocument");
      if (!action) {
        setToolMessage("Formatting is unavailable for this language.");
        return;
      }
      await action.run();
      setToolMessage("Document formatted.");
    } catch {
      setError("Could not format the document.");
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(content);
      setToolMessage("Code copied.");
    } catch {
      setError("Clipboard access is unavailable. Select and copy the code manually.");
    }
  }

  const statusLabel = !socket
    ? "Connecting"
    : !connected
      ? "Reconnecting"
      : !ready || saveState === "syncing"
        ? "Syncing"
        : saveState === "saving"
          ? "Saving"
          : "Synced";

  return (
    <section className="glass-panel min-w-0 overflow-hidden rounded-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-slate-950/25 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3">
          <div>
            <p className="eyebrow !text-[10px]">Shared workspace</p>
            <h2 className="mt-1 font-semibold">Code editor</h2>
          </div>
          <span aria-live="polite" className={`text-xs ${connected && ready ? "text-emerald-400" : "text-amber-400"}`}>
            {statusLabel}
          </span>
          <span className="hidden text-xs text-slate-500 sm:inline">{peerConnected ? "Collaborator online" : "Waiting for collaborator"}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Language"
            value={language}
            disabled={!ready}
            onChange={(event) => {
              const next = languages.find((option) => option === event.target.value);
              if (next) changeLanguage(next);
            }}
            className="input-field !w-auto !py-1.5 text-xs capitalize"
          >
            {languages.map((option) => <option key={option}>{option}</option>)}
          </select>
          <button type="button" onClick={() => void formatDocument()} disabled={!ready} className="button-secondary !rounded-lg !px-2.5 !py-1.5 text-xs disabled:opacity-40">
            Format
          </button>
          <button type="button" onClick={() => void copyCode()} disabled={!ready} className="button-secondary !rounded-lg !px-2.5 !py-1.5 text-xs disabled:opacity-40">
            Copy
          </button>
          <div className="flex items-center rounded-lg border border-white/10 bg-slate-950/40">
            <button type="button" aria-label="Decrease editor font size" onClick={() => setFontSize((size) => Math.max(10, size - 1))} className="px-2 py-1.5 text-xs text-slate-300 hover:text-white">A-</button>
            <span aria-label="Editor font size" className="min-w-8 text-center text-[10px] text-slate-500">{fontSize}px</span>
            <button type="button" aria-label="Increase editor font size" onClick={() => setFontSize((size) => Math.min(24, size + 1))} className="px-2 py-1.5 text-xs text-slate-300 hover:text-white">A+</button>
          </div>
          <button type="button" aria-pressed={minimapEnabled} onClick={() => setMinimapEnabled((enabled) => !enabled)} className="button-secondary !rounded-lg !px-2.5 !py-1.5 text-xs aria-pressed:border-cyan-300/30 aria-pressed:text-cyan-100">
            Minimap
          </button>
          <button type="button" aria-pressed={wordWrap} onClick={() => setWordWrap((enabled) => !enabled)} className="button-secondary !rounded-lg !px-2.5 !py-1.5 text-xs aria-pressed:border-cyan-300/30 aria-pressed:text-cyan-100">
            Wrap
          </button>
        </div>
      </div>
      {error && <p role="alert" className="border-b border-rose-300/10 bg-rose-300/[0.04] px-4 py-2 text-xs text-rose-200">{error}</p>}
      {toolMessage && <p aria-live="polite" className="border-b border-white/[0.05] px-4 py-2 text-xs text-slate-400">{toolMessage}</p>}
      <div className="h-[min(65vh,720px)] min-h-[360px]">
        {ready
          ? <Editor
              height="100%"
              language={language}
              value={content}
              onChange={change}
              onMount={onMount}
              theme="vs-dark"
              options={{
                automaticLayout: true,
                minimap: { enabled: minimapEnabled },
                fontSize,
                wordWrap: wordWrap ? "on" : "off",
                scrollBeyondLastLine: false,
                formatOnPaste: true,
                tabSize: 2
              }}
            />
          : <p className="p-5 text-sm text-slate-400">{connected ? "Syncing shared editor..." : "Waiting for the server connection..."}</p>}
      </div>
      <footer className="flex items-center justify-between border-t border-white/[0.07] bg-slate-950/25 px-4 py-2 text-[10px] text-slate-600 sm:px-5">
        <span>Shared buffer <span className="mx-1 text-slate-700">/</span> 200 KB limit</span>
        <span>{content.length.toLocaleString()} characters</span>
      </footer>
    </section>
  );
}
