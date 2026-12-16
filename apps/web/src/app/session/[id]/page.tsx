"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { ChatPanel } from "../../../components/chat/ChatPanel";
import { CodeEditor } from "../../../components/editor/CodeEditor";
import { VideoPanel } from "../../../components/video/VideoPanel";
import { useSocket } from "../../../hooks/useSocket";
import { createSupabaseBrowserClient } from "../../../lib/supabase/client";
import { socketEvents, type SessionStatus } from "@devbridge/shared";

export default function SessionPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const socket = useSocket();
  const [status, setStatus] = useState<SessionStatus | "Loading session..." | "Session unavailable">("Loading session...");
  const [role, setRole] = useState<"mentor" | "student" | null>(null);
  const [userId, setUserId] = useState("");
  const [language, setLanguage] = useState<"javascript" | "typescript" | "python" | "java" | "cpp" | "html" | "css" | "json">("typescript");
  const [canAccess, setCanAccess] = useState(false);
  const [error, setError] = useState("");
  const [transitioning, setTransitioning] = useState(false);
  const invite = searchParams.get("invite");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setError("");
        const supabase = createSupabaseBrowserClient();
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        const accessToken = sessionData.session?.access_token;
        if (sessionError || !accessToken) {
          if (active) {
            setStatus("Session unavailable");
            setError("Please log in to join this session.");
          }
          return;
        }
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData.user) {
          if (active) {
            setStatus("Session unavailable");
            setError("Your login session has expired. Log in again.");
          }
          return;
        }
        if (!active) return;
        setUserId(userData.user.id);
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", userData.user.id)
          .maybeSingle();
        if (profileError || (profile?.role !== "mentor" && profile?.role !== "student")) {
          if (active) setError("Your account profile is missing. Contact the mentor platform administrator.");
          return;
        }
        if (!active) return;
        setRole(profile.role);

        const apiBase = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000";
        if (invite) {
          const join = await fetch(`${apiBase}/api/sessions/${params.id}/join?invite=${encodeURIComponent(invite)}`, {
            headers: { authorization: `Bearer ${accessToken}` }
          });
          if (!join.ok) {
            const body = await join.json().catch(() => ({}));
            if (active) {
              setStatus("Session unavailable");
              setError(body.error?.message ?? "Unable to join this session.");
            }
            return;
          }
        }

        const response = await fetch(`${apiBase}/api/sessions/${params.id}`, {
          headers: { authorization: `Bearer ${accessToken}` }
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          if (active) {
            setStatus("Session unavailable");
            setError(body.error?.message ?? "You do not have access to this session.");
          }
          return;
        }
        const body = await response.json();
        if (active) {
          setLanguage(body.session.language);
          setStatus(body.session.status);
          setCanAccess(true);
        }
      } catch {
        if (active) {
          setStatus("Session unavailable");
          setError("Unable to reach the session service. Check that the server is running.");
        }
      }
    }
    void load();
    return () => { active = false; };
  }, [params.id, invite]);

  useEffect(() => {
    if (!socket || !canAccess || status === "ended") return;
    const joinRoom = () => {
      setError("");
      socket.emit(socketEvents.joinSession, { sessionId: params.id });
    };
    const onStarted = () => setStatus("active");
    const onEnded = () => setStatus("ended");
    const onDisconnect = () => setError("Connection lost. Reconnecting to the session...");
    const onSocketError = (payload: { message?: string }) => setError(payload.message ?? "The session connection was rejected.");
    socket.on("connect", joinRoom);
    socket.on("disconnect", onDisconnect);
    socket.on(socketEvents.sessionStarted, onStarted);
    socket.on(socketEvents.sessionEnded, onEnded);
    socket.on(socketEvents.error, onSocketError);
    if (socket.connected) joinRoom();
    return () => {
      socket.off("connect", joinRoom);
      socket.off("disconnect", onDisconnect);
      socket.off(socketEvents.sessionStarted, onStarted);
      socket.off(socketEvents.sessionEnded, onEnded);
      socket.off(socketEvents.error, onSocketError);
      if (socket.connected) socket.emit(socketEvents.leaveSession, { sessionId: params.id });
    };
  }, [socket, params.id, canAccess, status]);

  async function transition(action: "start" | "end") {
    if (transitioning) return;
    setTransitioning(true);
    try {
      setError("");
      const supabase = createSupabaseBrowserClient();
      const { data, error: sessionError } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (sessionError || !token) {
        setError("Your login session has expired. Log in again.");
        return;
      }
      const apiBase = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000";
      const response = await fetch(`${apiBase}/api/sessions/${params.id}/${action}`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}` }
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error?.message ?? "Unable to update the session.");
        return;
      }
      setStatus(body.session.status);
    } catch {
      setError("Unable to reach the session service. Check that the server is running.");
    } finally {
      setTransitioning(false);
    }
  }

  if (!role || !canAccess) {
    return <main className="mx-auto max-w-5xl px-6 py-12"><p>{error || status}</p></main>;
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-sm text-cyan-400">{status}</p>
          <h1 className="text-2xl font-bold">Mentorship session</h1>
        </div>
        {role === "mentor" && (
          <div className="flex gap-2">
            {status === "scheduled" && <button disabled={transitioning} onClick={() => void transition("start")} className="rounded bg-cyan-400 px-4 py-2 font-semibold text-zinc-950 disabled:opacity-40">{transitioning ? "Starting..." : "Start"}</button>}
            {status === "active" && <button disabled={transitioning} onClick={() => void transition("end")} className="rounded border border-red-700 px-4 py-2 text-red-300 disabled:opacity-40">{transitioning ? "Ending..." : "End"}</button>}
          </div>
        )}
      </header>
      {error && <p role="alert" className="mb-4 text-sm text-red-400">{error}</p>}
      {status === "ended" ? (
        <section className="rounded-lg border border-zinc-800 p-8 text-center">
          <h2 className="text-2xl font-semibold">This session has ended</h2>
          <p className="mt-2 text-zinc-400">The editor, chat, and video room are now read-only.</p>
        </section>
      ) : status === "scheduled" ? (
        <section className="rounded-lg border border-zinc-800 p-8 text-center">
          <h2 className="text-xl font-semibold">Waiting for the mentor to start</h2>
          <p className="mt-2 text-zinc-400">Collaboration, chat, and video will be available when the session is active.</p>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
          <div className="space-y-6">
            <CodeEditor socket={socket} sessionId={params.id} userId={userId} initialLanguage={language} />
            <VideoPanel socket={socket} sessionId={params.id} role={role} />
          </div>
          <ChatPanel socket={socket} sessionId={params.id} userId={userId} />
        </div>
      )}
    </main>
  );
}
