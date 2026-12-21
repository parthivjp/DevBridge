"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ChatPanel } from "../../../components/chat/ChatPanel";
import { CodeEditor } from "../../../components/editor/CodeEditor";
import { VideoPanel } from "../../../components/video/VideoPanel";
import { useSocket } from "../../../hooks/useSocket";
import { createSupabaseBrowserClient } from "../../../lib/supabase/client";
import { serverApiUrl } from "../../../lib/serverUrl";
import { socketEvents, type SessionStatus } from "@devbridge/shared";

async function getResponseError(response: Response, fallback: string): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === "object" && body !== null && "error" in body) {
    const apiError = body.error;
    if (typeof apiError === "object" && apiError !== null && "message" in apiError && typeof apiError.message === "string") {
      return apiError.message;
    }
  }
  return `${fallback} (HTTP ${response.status}).`;
}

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
  const sessionReturnPath = `/session/${params.id}${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`;
  const loginHref = `/login?${new URLSearchParams({ next: sessionReturnPath }).toString()}`;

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

        if (invite) {
          const join = await fetch(serverApiUrl(`sessions/${params.id}/join?invite=${encodeURIComponent(invite)}`), {
            method: "POST",
            headers: { authorization: `Bearer ${accessToken}` }
          });
          if (!join.ok) {
            if (active) {
              setStatus("Session unavailable");
              setError(await getResponseError(join, "Unable to join this session"));
            }
            return;
          }
        }

        const response = await fetch(serverApiUrl(`sessions/${params.id}`), {
          headers: { authorization: `Bearer ${accessToken}` }
        });
        if (!response.ok) {
          if (active) {
            setStatus("Session unavailable");
            setError(await getResponseError(response, "You do not have access to this session"));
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
      const response = await fetch(serverApiUrl(`sessions/${params.id}/${action}`), {
        method: "POST",
        headers: { authorization: `Bearer ${token}` }
      });
      if (!response.ok) {
        setError(await getResponseError(response, "Unable to update the session"));
        return;
      }
      const body = await response.json();
      setStatus(body.session.status);
    } catch {
      setError("Unable to reach the session service. Check that the server is running.");
    } finally {
      setTransitioning(false);
    }
  }

  if (!role || !canAccess) {
    return (
      <main className="min-h-screen px-5 py-8 sm:px-8 sm:py-12">
        <div className="mx-auto max-w-3xl">
          <Link href="/dashboard" className="mb-8 inline-flex items-center gap-3 text-sm text-slate-400 hover:text-white">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-violet-300 font-black text-slate-950">D</span>
            <span>Back to dashboard</span>
          </Link>
          <section className="glass-panel animate-enter rounded-3xl p-7 sm:p-10">
            <span className={`grid h-12 w-12 place-items-center rounded-2xl ${error ? "bg-rose-300/10 text-rose-200" : "bg-cyan-300/10 text-cyan-200"}`}>
              {error ? "!" : <span className="animate-pulse">◌</span>}
            </span>
            <h1 className="mt-5 text-2xl font-semibold">{error ? "This room needs attention" : "Opening your session..."}</h1>
            <p role={error ? "alert" : undefined} className="mt-2 text-sm leading-6 text-slate-400">{error || status}</p>
            {error && <Link href={loginHref} className="button-primary mt-6">Sign in to continue <span aria-hidden="true">→</span></Link>}
          </section>
        </div>
      </main>
    );
  }

  const statusStyles = status === "active"
    ? "border-emerald-300/20 bg-emerald-300/[0.07] text-emerald-200"
    : status === "scheduled"
      ? "border-cyan-300/20 bg-cyan-300/[0.07] text-cyan-100"
      : "border-slate-400/15 bg-slate-400/[0.05] text-slate-400";

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-5 sm:px-7 sm:pt-7">
        <header className="animate-enter flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-300 hover:border-cyan-300/30 hover:text-cyan-100" aria-label="Back to dashboard">←</Link>
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-violet-300 font-black text-slate-950">D</span>
              <div>
                <p className="text-sm font-bold tracking-tight">dev<span className="text-cyan-300">bridge</span></p>
                <p className="text-[10px] uppercase tracking-[0.16em] text-slate-600">Private session room</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs capitalize text-slate-400">{role}</span>
            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium capitalize ${statusStyles}`}>
              {status === "active" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />}
              {status}
            </span>
          </div>
        </header>

        <section className="glass-panel animate-enter animation-delay-100 mt-6 flex flex-wrap items-center justify-between gap-5 rounded-3xl p-5 sm:p-7">
          <div>
            <p className="eyebrow">{status === "active" ? "You are in the room" : "Mentorship workspace"}</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Mentorship session</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="rounded-lg border border-white/[0.08] bg-slate-950/40 px-2.5 py-1.5 capitalize">{language}</span>
              <span className="rounded-lg border border-white/[0.08] bg-slate-950/40 px-2.5 py-1.5">{params.id.slice(0, 8)}</span>
              <span>Changes sync automatically</span>
            </div>
          </div>
          {role === "mentor" && (
            <div className="flex gap-2">
              {status === "scheduled" && (
                <button disabled={transitioning} onClick={() => void transition("start")} className="button-primary">
                  {transitioning ? "Starting..." : "Start session"} {!transitioning && <span aria-hidden="true">→</span>}
                </button>
              )}
              {status === "active" && (
                <button disabled={transitioning} onClick={() => void transition("end")} className="inline-flex items-center gap-2 rounded-xl border border-rose-300/20 bg-rose-300/[0.06] px-4 py-2.5 font-semibold text-rose-200 transition hover:border-rose-300/40 hover:bg-rose-300/10 disabled:opacity-50">
                  {transitioning ? "Ending..." : "End session"}
                </button>
              )}
            </div>
          )}
        </section>

        {error && <p role="alert" className="mt-5 rounded-xl border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-200">{error}</p>}

        {status === "ended" ? (
          <section className="glass-panel animate-enter mx-auto mt-10 max-w-2xl rounded-3xl p-8 text-center sm:p-12">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-violet-300/20 bg-violet-300/[0.07] text-2xl text-violet-200">✓</span>
            <p className="eyebrow mt-6">Session complete</p>
            <h2 className="mt-2 text-2xl font-semibold">This session has ended</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">The editor, chat, and video room are now read-only. You can return to your dashboard to review other sessions.</p>
            <Link href="/dashboard" className="button-secondary mt-6">Back to dashboard <span aria-hidden="true">→</span></Link>
          </section>
        ) : status === "scheduled" ? (
          <section className="glass-panel animate-enter mx-auto mt-10 max-w-3xl rounded-3xl p-8 text-center sm:p-12">
            <span className="animate-glow mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.06] text-2xl text-cyan-200">⌁</span>
            <p className="eyebrow mt-6">Room is ready</p>
            <h2 className="mt-2 text-2xl font-semibold">Waiting for the mentor to start</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-400">Once the session starts, your shared editor, chat, and video space will be available here.</p>
            <div className="mx-auto mt-7 flex max-w-md items-center justify-center gap-3 rounded-2xl border border-white/[0.07] bg-slate-950/35 px-4 py-3 text-xs text-slate-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300" />
              You can keep this page open
            </div>
          </section>
        ) : (
          <div className="mt-6 grid animate-enter animation-delay-200 gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(340px,0.82fr)]">
            <CodeEditor socket={socket} sessionId={params.id} userId={userId} initialLanguage={language} />
            <aside className="flex min-w-0 flex-col gap-5">
              <ChatPanel socket={socket} sessionId={params.id} userId={userId} />
              <VideoPanel socket={socket} sessionId={params.id} role={role} />
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
