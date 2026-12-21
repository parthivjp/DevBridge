"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";
import { signupSchema } from "@devbridge/shared";
import { AuthShell } from "../../components/auth/AuthShell";
import { safeReturnPath } from "../../lib/navigation";

export default function SignupPage() {
  const router = useRouter();
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"mentor" | "student">("student");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setReturnTo(safeReturnPath(new URLSearchParams(window.location.search).get("next"), window.location.origin));
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const parsed = signupSchema.safeParse({ email, password, role, displayName });
    if (!parsed.success) {
      setError("Use a valid name, email, and a strong password with uppercase, lowercase, and a number.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const destination = safeReturnPath(new URLSearchParams(window.location.search).get("next"), window.location.origin);
      const emailRedirect = new URL("/login", window.location.origin);
      if (destination) emailRedirect.searchParams.set("next", destination);
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: { role: parsed.data.role, display_name: parsed.data.displayName },
          emailRedirectTo: emailRedirect.toString()
        }
      });
      if (signUpError) {
        setError("Unable to create account. Check that the email is valid and not already registered.");
        return;
      }
      if (!data.user) {
        setError("Supabase did not return an account. Check the Supabase Auth logs.");
        return;
      }
      if (!data.session) {
        setNotice("Account created. Confirm your email using the link in your inbox, then log in.");
        return;
      }
      router.push(destination ?? "/dashboard");
    } catch {
      setError("Unable to reach the account service. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const loginHref = returnTo ? `/login?${new URLSearchParams({ next: returnTo }).toString()}` : "/login";

  return (
    <AuthShell title="Create your account" description="Choose your role and create a space to learn, share, and build.">
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">{error}</p>}
      {notice && (
        <div role="status" className="mb-5 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.07] px-4 py-3 text-sm text-emerald-100">
          <p>{notice}</p>
          <p className="mt-2 text-emerald-100/70">After confirming your email, <Link href={loginHref} className="font-semibold underline underline-offset-4">log in to continue</Link>.</p>
        </div>
      )}
      <form onSubmit={submit} className="space-y-4">
        <label className="field-label">
          Display name
          <input
            autoComplete="name"
            required
            className="input-field mt-2"
            placeholder="How should we address you?"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </label>
        <label className="field-label">
          Email
          <input
            type="email"
            autoComplete="email"
            required
            className="input-field mt-2"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="field-label">
          Password
          <input
            type="password"
            autoComplete="new-password"
            required
            className="input-field mt-2"
            placeholder="Create a strong password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <p className="-mt-2 text-xs text-slate-500">Use uppercase and lowercase letters, plus at least one number.</p>

        <fieldset className="pt-1">
          <legend className="field-label">I&apos;m joining as a...</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {(["student", "mentor"] as const).map((option) => (
              <label key={option} className={`cursor-pointer rounded-2xl border p-3 transition ${role === option ? "border-cyan-300/50 bg-cyan-300/[0.08] shadow-[0_0_24px_rgba(34,211,238,0.07)]" : "border-white/10 bg-white/[0.02] hover:border-white/20"}`}>
                <input
                  type="radio"
                  name="role"
                  value={option}
                  aria-label={option}
                  checked={role === option}
                  onChange={() => setRole(option)}
                  className="sr-only"
                />
                <span className="flex items-center justify-between">
                  <span className="font-semibold capitalize text-slate-100">{option}</span>
                  <span className={`grid h-5 w-5 place-items-center rounded-full border text-[10px] ${role === option ? "border-cyan-200 bg-cyan-200 text-slate-950" : "border-slate-600 text-transparent"}`}>✓</span>
                </span>
                <span className="mt-1 block text-xs leading-5 text-slate-500">
                  {option === "student" ? "Join a session and learn by building." : "Create sessions and guide a learner."}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" disabled={submitting} className="button-primary mt-2 w-full">
          {submitting ? "Creating your account..." : "Create account"}
          {!submitting && <span aria-hidden="true">→</span>}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        Already have an account? <Link href={loginHref} className="font-semibold text-cyan-200 hover:text-cyan-100">Sign in</Link>
      </p>
    </AuthShell>
  );
}
