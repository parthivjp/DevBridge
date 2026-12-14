"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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

  async function load() {
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    const response = await fetch("http://localhost:4000/api/sessions", {
      headers: { authorization: `Bearer ${data.session.access_token}` }
    });
    if (response.ok) {
      const body = await response.json();
      setSessions(body.sessions);
    }
  }

  useEffect(() => { void load(); }, []);

  async function createSession(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (title.trim().length < 3) {
      setError("Title must be at least 3 characters.");
      return;
    }
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    const response = await fetch("http://localhost:4000/api/sessions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${data.session.access_token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({ title: title.trim(), language })
    });
    if (!response.ok) {
      const body = await response.json();
      setError(body.error?.message ?? "Unable to create session.");
      return;
    }
    const body = await response.json();
    setInviteLinks((current) => ({
      ...current,
      [body.session.id]: `${window.location.origin}/session/${body.session.id}?invite=${body.inviteToken}`
    }));
    setTitle("");
    await load();
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <p className="text-sm text-cyan-400">{role}</p>
      <h1 className="mt-1 text-3xl font-bold">Welcome{displayName ? `, ${displayName}` : ""}</h1>
      {role === "mentor" && (
        <form onSubmit={createSession} className="mt-8 flex flex-wrap gap-3 rounded-lg border border-zinc-800 p-4">
          <input aria-label="Session title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Session title" className="min-w-64 flex-1 rounded border border-zinc-700 bg-zinc-950 px-3 py-2" />
          <select aria-label="Session language" value={language} onChange={(event) => setLanguage(event.target.value)} className="rounded border border-zinc-700 bg-zinc-950 px-3 py-2">
            {["javascript", "typescript", "python", "java", "cpp", "html", "css", "json"].map((option) => <option key={option}>{option}</option>)}
          </select>
          <button type="submit" className="rounded bg-cyan-400 px-4 py-2 font-semibold text-zinc-950">Create session</button>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
      <section className="mt-10 rounded-lg border border-zinc-800 p-6">
        <h2 className="text-xl font-semibold">Sessions</h2>
        {sessions.length === 0 ? <p className="mt-2 text-zinc-400">No sessions yet.</p> : (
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
