"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createSessionSchema } from "@devbridge/shared";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";
import { serverApiUrl } from "../../lib/serverUrl";

type SessionSummary = {
  id: string;
  title: string;
  language: string;
  status: "scheduled" | "active" | "ended";
  student_id: string | null;
  expires_at: string;
};
const statDelayClasses = ["animation-delay-200", "animation-delay-300", "animation-delay-400"];

export function DashboardClient({ role, displayName }: { role: "mentor" | "student"; displayName: string }) {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("typescript");
  const [inviteLinks, setInviteLinks] = useState<Record<string, string>>({});
  const [inviteFeedback, setInviteFeedback] = useState<Record<string, string>>({});
  const [generatingInvite, setGeneratingInvite] = useState<string | null>(null);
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
      const response = await fetch(serverApiUrl("sessions"), {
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
      const response = await fetch(serverApiUrl("sessions"), {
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

  async function generateInvite(sessionId: string) {
    if (generatingInvite) return;
    setGeneratingInvite(sessionId);
    setInviteFeedback((current) => ({ ...current, [sessionId]: "" }));
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !data.session) {
        setInviteFeedback((current) => ({ ...current, [sessionId]: "Your login session has expired. Log in again." }));
        return;
      }
      const response = await fetch(serverApiUrl(`sessions/${sessionId}/invite`), {
        method: "POST",
        headers: { authorization: `Bearer ${data.session.access_token}` }
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || typeof body.inviteToken !== "string") {
        setInviteFeedback((current) => ({
          ...current,
          [sessionId]: body.error?.message ?? "Unable to generate an invite link."
        }));
        return;
      }
      const inviteLink = `${window.location.origin}/session/${sessionId}?invite=${encodeURIComponent(body.inviteToken)}`;
      setInviteLinks((current) => ({ ...current, [sessionId]: inviteLink }));
      setSessions((current) => current.map((session) => session.id === sessionId
        ? { ...session, expires_at: body.session.expires_at }
        : session));
      setInviteFeedback((current) => ({
        ...current,
        [sessionId]: "New invite link generated. Any previously generated link for this session is now invalid."
      }));
    } catch {
      setInviteFeedback((current) => ({ ...current, [sessionId]: "Unable to reach the session service. Check that the server is running." }));
    } finally {
      setGeneratingInvite(null);
    }
  }

  async function copyInvite(sessionId: string) {
    const inviteLink = inviteLinks[sessionId];
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteFeedback((current) => ({ ...current, [sessionId]: "Invite link copied. Share it only with the intended student." }));
    } catch {
      setInviteFeedback((current) => ({ ...current, [sessionId]: "Copy was blocked. Select the invite link above and copy it manually." }));
    }
  }

  const activeCount = sessions.filter((session) => session.status === "active").length;
  const scheduledCount = sessions.filter((session) => session.status === "scheduled").length;
  const endedCount = sessions.filter((session) => session.status === "ended").length;

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-7xl px-5 pb-16 pt-6 sm:px-8 sm:pt-8">
        <header className="animate-enter flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label="DevBridge home">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-violet-300 font-black text-slate-950">D</span>
            <span className="font-bold tracking-tight">dev<span className="text-cyan-300">bridge</span></span>
          </Link>
          <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs capitalize text-slate-300">{role} workspace</span>
        </header>

        <section className="glass-panel animate-enter animation-delay-100 relative mt-8 overflow-hidden rounded-3xl p-6 sm:p-9">
          <div aria-hidden="true" className="animate-glow absolute -right-20 -top-32 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="relative">
            <p className="eyebrow">{role === "mentor" ? "Mentor workspace" : "Student workspace"}</p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{role === "mentor" ? "Mentor dashboard" : "Student dashboard"}</h1>
            <p className="mt-2 text-slate-400">Welcome{displayName ? `, ${displayName}` : ""}. {role === "mentor" ? "Ready to help someone make progress?" : "Your next learning session starts here."}</p>
          </div>
          <div className="relative mt-7 grid grid-cols-3 gap-3 sm:max-w-xl sm:gap-4">
            {[
              { label: "Active", value: activeCount, color: "text-emerald-300" },
              { label: "Upcoming", value: scheduledCount, color: "text-cyan-200" },
              { label: "Completed", value: endedCount, color: "text-violet-200" }
            ].map((stat, index) => (
              <div key={stat.label} className={`animate-enter rounded-2xl border border-white/[0.07] bg-slate-950/35 p-3 ${statDelayClasses[index]} sm:p-4`}>
                <p className="text-[10px] uppercase tracking-wider text-slate-500 sm:text-xs">{stat.label}</p>
                <p className={`mt-1 text-2xl font-semibold ${stat.color}`}>{loading ? "—" : stat.value}</p>
              </div>
            ))}
          </div>
        </section>

        {error && <p role="alert" className="mt-5 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-sm text-rose-200">{error}</p>}

        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]">
          <section className="animate-enter animation-delay-200">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Your activity</p>
                <h2 className="mt-2 text-2xl font-semibold">{role === "mentor" ? "Your sessions" : "Sessions you joined"}</h2>
              </div>
              <span className="text-xs text-slate-500">{loading ? "Updating..." : `${sessions.length} total`}</span>
            </div>
            {loading ? (
              <div className="space-y-3" aria-label="Loading sessions">
                {[0, 1].map((item) => <div key={item} className="glass-panel h-24 animate-pulse rounded-2xl" />)}
              </div>
            ) : sessions.length === 0 ? (
              <div className="glass-panel rounded-3xl p-8 text-center sm:p-12">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.06] text-2xl text-cyan-200">⌁</span>
                <h3 className="mt-5 text-lg font-semibold">No sessions yet</h3>
                {role === "student" ? (
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
                    No session appears here until you join using your mentor&apos;s invite link. Ask your mentor to generate and share one, then open it while signed in to this student account.
                  </p>
                ) : (
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">Create your first session and invite a student to start working together.</p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {sessions.map((session, index) => {
                  const statusStyle = session.status === "active"
                    ? "border-emerald-300/20 bg-emerald-300/[0.07] text-emerald-200"
                    : session.status === "scheduled"
                      ? "border-cyan-300/20 bg-cyan-300/[0.07] text-cyan-100"
                      : "border-slate-400/15 bg-slate-400/[0.05] text-slate-400";
                  return (
                    <article key={session.id} className="glass-panel animate-enter rounded-2xl p-5 transition hover:-translate-y-0.5 hover:border-cyan-300/20" style={{ animationDelay: `${index * 70}ms` }}>
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate text-lg font-semibold">{session.title}</h3>
                            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${statusStyle}`}>{session.status}</span>
                          </div>
                          <p className="mt-1 text-sm capitalize text-slate-500">{session.language} <span className="mx-1 text-slate-700">/</span> {role === "mentor" && session.student_id ? "Student joined" : session.status === "scheduled" ? "Waiting to begin" : "Mentorship room"}</p>
                        </div>
                        <Link href={`/session/${session.id}`} className="button-secondary !rounded-xl !px-4 !py-2 text-sm">
                          {session.status === "active" ? "Rejoin room" : "Open session"} <span aria-hidden="true">→</span>
                        </Link>
                      </div>
                      {role === "mentor" && session.status === "scheduled" && !session.student_id && (
                        <div className="mt-5 border-t border-white/[0.07] pt-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-medium text-slate-200">Invite your student</p>
                              <p className="mt-1 text-xs text-slate-500">One student per private link. Links expire after 24 hours.</p>
                            </div>
                            <span className="rounded-lg bg-slate-950/60 px-2 py-1 text-[10px] text-slate-500">Invite only</span>
                          </div>
                          {inviteLinks[session.id] ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <input
                                aria-label={`Invite link for ${session.title}`}
                                readOnly
                                value={inviteLinks[session.id]}
                                onFocus={(event) => event.currentTarget.select()}
                                className="input-field min-w-0 flex-1 !py-2 text-xs text-cyan-100"
                              />
                              <button type="button" onClick={() => void copyInvite(session.id)} className="button-secondary !rounded-xl !px-3 !py-2 text-xs">Copy invite</button>
                              <button type="button" disabled={generatingInvite !== null} onClick={() => void generateInvite(session.id)} className="button-secondary !rounded-xl !px-3 !py-2 text-xs disabled:opacity-40">{generatingInvite === session.id ? "Generating..." : "Replace link"}</button>
                            </div>
                          ) : (
                            <button type="button" disabled={generatingInvite !== null} onClick={() => void generateInvite(session.id)} className="button-secondary mt-3 !rounded-xl !px-3 !py-2 text-xs text-cyan-100 disabled:opacity-40">
                              {generatingInvite === session.id ? "Generating..." : "Generate invite link"}
                            </button>
                          )}
                          {inviteFeedback[session.id] && <p role="status" className="mt-2 text-xs text-slate-400">{inviteFeedback[session.id]}</p>}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="space-y-4">
            {role === "mentor" ? (
              <section className="glass-panel animate-enter animation-delay-300 rounded-3xl p-5 sm:p-6">
                <div className="mb-5">
                  <p className="eyebrow">Create room</p>
                  <h2 className="mt-2 text-xl font-semibold">Start a new session</h2>
                  <p className="mt-1 text-sm text-slate-500">Set up a private workspace for your next student.</p>
                </div>
                <form onSubmit={createSession} className="space-y-4">
                  <label className="field-label">
                    Session title
                    <input
                      aria-label="Session title"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      maxLength={120}
                      placeholder="e.g. Python fundamentals"
                      className="input-field mt-2"
                    />
                  </label>
                  <label className="field-label">
                    Starting language
                    <select aria-label="Session language" value={language} onChange={(event) => setLanguage(event.target.value)} className="input-field mt-2">
                      {["javascript", "typescript", "python", "java", "cpp", "html", "css", "json"].map((option) => <option key={option}>{option}</option>)}
                    </select>
                  </label>
                  <button type="submit" disabled={creating} className="button-primary w-full">
                    {creating ? "Creating..." : "Create session"}
                    {!creating && <span aria-hidden="true">+</span>}
                  </button>
                </form>
              </section>
            ) : (
              <section className="glass-panel animate-enter animation-delay-300 rounded-3xl p-5 sm:p-6">
                <p className="eyebrow">Your next step</p>
                <h2 className="mt-2 text-xl font-semibold">Join your mentor&apos;s room</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">Ask your mentor to share an invite link. Open it while signed in to this student account and the room will appear here automatically.</p>
                <div className="mt-5 space-y-3">
                  {["Get a private invite link", "Sign in to your student account", "Open the link to join"].map((step, index) => (
                    <div key={step} className="flex items-center gap-3 text-sm text-slate-300">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-cyan-300/15 bg-cyan-300/[0.05] font-mono text-[10px] text-cyan-200">0{index + 1}</span>
                      {step}
                    </div>
                  ))}
                </div>
              </section>
            )}
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 text-xs leading-5 text-slate-500">
              <span className="font-semibold text-slate-300">Private by default.</span> Your code room is only accessible to its mentor and invited student.
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
