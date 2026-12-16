"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createSessionSchema } from "@devbridge/shared";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";

type SessionSummary = {
  id: string;
  title: string;
  language: string;
  status: "scheduled" | "active" | "ended";
};

export function DashboardClient({ role, displayName }: { role: "mentor" | "student"; displayName: string }) {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("typescript");
  const [inviteLinks, setInviteLinks] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !data.session) {
        setError("Your login session has expired. Log in again to view sessions.");
        return;
      }
      const apiBase = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000";
      const response = await fetch(`${apiBase}/api/sessions`, {
        headers: { authorization: `Bearer ${data.session.access_token}` }
      });
      if (!response.ok) {
        setError(response.status === 401
          ? "Your login session has expired. Log in again to view sessions."
          : "Unable to load sessions. Please try again.");
        return;
      }
      const body = await response.json() as { sessions?: SessionSummary[] };
      setSessions(Array.isArray(body.sessions) ? body.sessions : []);
      setError("");
    } catch {
      setError("Unable to reach the session service. Check that the server is running.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadSessions(); }, [loadSessions]);

  async function createSession(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsed = createSessionSchema.safeParse({ title, language });
    if (!parsed.success) {
      setError("Enter a title between 3 and 120 characters and choose a supported language.");
      return;
    }
    setCreating(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !data.session) {
        setError("Your login session has expired. Log in again to create a session.");
        return;
      }
      const apiBase = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000";
      const response = await fetch(`${apiBase}/api/sessions`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${data.session.access_token}`,
          "content-type": "application/json"
        },
        body: JSON.stringify(parsed.data)
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error?.message ?? "Unable to create session. Please try again.");
        return;
      }
      setInviteLinks((current) => ({
        ...current,
        [body.session.id]: `${window.location.origin}/session/${body.session.id}?invite=${body.inviteToken}`
      }));
      setTitle("");
      await loadSessions();
    } catch {
      setError("Unable to reach the session service. Check that the server is running.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <p className="text-sm text-cyan-400">{role}</p>
      <h1 className="mt-1 text-3xl font-bold">{role === "mentor" ? "Mentor dashboard" : "Student dashboard"}</h1>
      <p className="mt-2 text-zinc-400">Welcome{displayName ? `, ${displayName}` : ""}</p>
      {role === "student" && (
        <p className="mt-5 rounded-lg border border-zinc-800 p-4 text-zinc-300">
          Join a private session using the invite link shared by your mentor. Your role is stored in your profile and cannot be changed here.
        </p>
      )}
      {role === "mentor" && (
        <form onSubmit={createSession} className="mt-8 flex flex-wrap gap-3 rounded-lg border border-zinc-800 p-4">
          <input aria-label="Session title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Session title" className="min-w-64 flex-1 rounded border border-zinc-700 bg-zinc-950 px-3 py-2" />
          <select aria-label="Session language" value={language} onChange={(event) => setLanguage(event.target.value)} className="rounded border border-zinc-700 bg-zinc-950 px-3 py-2">
            {["javascript", "typescript", "python", "java", "cpp", "html", "css", "json"].map((option) => <option key={option}>{option}</option>)}
          </select>
          <button type="submit" disabled={creating} className="rounded bg-cyan-400 px-4 py-2 font-semibold text-zinc-950 disabled:opacity-50">{creating ? "Creating..." : "Create session"}</button>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
      <section className="mt-10 rounded-lg border border-zinc-800 p-6">
        <h2 className="text-xl font-semibold">{role === "mentor" ? "Your mentorship sessions" : "Sessions you joined"}</h2>
        {loading ? <p className="mt-2 text-zinc-400">Loading sessions...</p> : sessions.length === 0 ? <p className="mt-2 text-zinc-400">No sessions yet.</p> : (
          <div className="mt-4 space-y-3">
            {sessions.map((session) => (
              <article key={session.id} className="rounded border border-zinc-800 p-4">
                <div className="flex items-center justify-between">
                  <div><h3 className="font-semibold">{session.title}</h3><p className="text-sm text-zinc-400">{session.language} - {session.status}</p></div>
                  <Link href={`/session/${session.id}`} className="rounded border border-zinc-700 px-3 py-2 text-sm">Open</Link>
                </div>
                {inviteLinks[session.id] && <p className="mt-3 break-all text-xs text-cyan-300">{inviteLinks[session.id]}</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
