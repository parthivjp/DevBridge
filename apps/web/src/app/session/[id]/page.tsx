"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { ChatPanel } from "../../../components/chat/ChatPanel";
import { CodeEditor } from "../../../components/editor/CodeEditor";
import { VideoPanel } from "../../../components/video/VideoPanel";
import { useSocket } from "../../../hooks/useSocket";
import { createSupabaseBrowserClient } from "../../../lib/supabase/client";

export default function SessionPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const socket = useSocket();
  const [status, setStatus] = useState("Loading session...");
  const [role, setRole] = useState<"mentor" | "student" | null>(null);
  const [userId, setUserId] = useState("");
  const [language, setLanguage] = useState<"javascript" | "typescript" | "python" | "java" | "cpp" | "html" | "css" | "json">("typescript");

  useEffect(() => {
    let active = true;
    async function load() {
      const supabase = createSupabaseBrowserClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        setStatus("Please log in to join this session.");
        return;
      }
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      setUserId(userData.user.id);
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
      if (profile?.role === "mentor" || profile?.role === "student") setRole(profile.role);

      const invite = searchParams.get("invite");
      if (invite) {
        const join = await fetch(`http://localhost:4000/api/sessions/${params.id}/join?invite=${encodeURIComponent(invite)}`, {
          headers: { authorization: `Bearer ${accessToken}` }
        });
        if (!join.ok) {
          const body = await join.json();
          if (active) setStatus(body.error?.message ?? "Unable to join this session.");
          return;
        }
      }

      const response = await fetch(`http://localhost:4000/api/sessions/${params.id}`, {
        headers: { authorization: `Bearer ${accessToken}` }
      });
      if (!response.ok) {
        if (active) setStatus("You do not have access to this session.");
        return;
      }
      const body = await response.json();
      if (active) {
        setLanguage(body.session.language);
        setStatus(body.session.status);
      }
    }
    void load();
    return () => { active = false; };
  }, [params.id, searchParams]);

  useEffect(() => {
    if (socket) socket.emit("session:join", { sessionId: params.id });
  }, [socket, params.id]);

  async function transition(action: "start" | "end") {
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    const response = await fetch(`http://localhost:4000/api/sessions/${params.id}/${action}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` }
    });
    if (response.ok) {
      const body = await response.json();
      setStatus(body.session.status);
    } else {
      const body = await response.json();
      setStatus(body.error?.message ?? "Unable to update the session.");
    }
  }

  if (!role) {
    return <main className="mx-auto max-w-5xl px-6 py-12"><p>{status}</p></main>;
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
            {status !== "active" && status !== "ended" && <button onClick={() => void transition("start")} className="rounded bg-cyan-400 px-4 py-2 font-semibold text-zinc-950">Start</button>}
            {status !== "ended" && <button onClick={() => void transition("end")} className="rounded border border-red-700 px-4 py-2 text-red-300">End</button>}
          </div>
        )}
      </header>
      {status === "ended" ? (
        <section className="rounded-lg border border-zinc-800 p-8 text-center">
          <h2 className="text-2xl font-semibold">This session has ended</h2>
          <p className="mt-2 text-zinc-400">The editor, chat, and video room are now read-only.</p>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
          <div className="space-y-6">
            <CodeEditor socket={socket} sessionId={params.id} userId={userId} initialLanguage={language} />
            <VideoPanel socket={socket} sessionId={params.id} role={role} />
          </div>
          <ChatPanel socket={socket} sessionId={params.id} />
        </div>
      )}
    </main>
  );
}
