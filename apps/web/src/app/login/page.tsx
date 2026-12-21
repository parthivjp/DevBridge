"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginSchema } from "@devbridge/shared";
import { AuthShell } from "../../components/auth/AuthShell";
import { PasswordField } from "../../components/auth/PasswordField";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";
import { safeReturnPath } from "../../lib/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmationExpired, setConfirmationExpired] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    setReturnTo(safeReturnPath(searchParams.get("next"), window.location.origin));
    const confirmation = searchParams.get("confirmation");
    if (confirmation === "expired") {
      setConfirmationExpired(true);
      setError("That email link has expired or was already used. Request a fresh confirmation or password-reset link, or try signing in.");
    } else if (confirmation === "failed") {
      setError("We couldn't verify that email link. Request a fresh link or try signing in.");
    }
    if (searchParams.get("confirmed") === "1") {
      setNotice("Email confirmed. Please log in to continue.");
    } else if (searchParams.get("password_reset") === "success") {
      setNotice("Your password was updated. Sign in with your new password.");
    }
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError("Enter a valid email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword(parsed.data);
      if (signInError) {
        setError("Login failed. Check your email and password. If email confirmation is enabled, confirm your email before logging in.");
        return;
      }
      if (!data.session) {
        setError("Login did not create a session. Confirm your email first if email confirmation is enabled.");
        return;
      }
      const destination = safeReturnPath(new URLSearchParams(window.location.search).get("next"), window.location.origin);
      router.push(destination ?? "/dashboard");
    } catch {
      setError("Unable to reach the sign-in service. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const signupHref = returnTo ? `/signup?${new URLSearchParams({ next: returnTo }).toString()}` : "/signup";
  const forgotPasswordHref = returnTo ? `/forgot-password?${new URLSearchParams({ next: returnTo }).toString()}` : "/forgot-password";

  return (
    <AuthShell title="Welcome back" description="Sign in to pick up where your next great idea begins.">
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">{error}</p>}
      {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.07] px-4 py-3 text-sm text-emerald-100">{notice}</p>}
      {confirmationExpired && (
        <p className="mb-5 text-sm text-slate-300">
          Need another link?{" "}
          <Link href={signupHref} className="font-semibold text-cyan-200 underline underline-offset-4">Request a new confirmation email</Link>
        </p>
      )}
      <form onSubmit={submit} className="space-y-5">
        <label className="field-label">
          Email address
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
        <PasswordField
          id="login-password"
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={setPassword}
        />
        <div className="-mt-3 text-right text-sm">
          <Link href={forgotPasswordHref} className="font-semibold text-cyan-200 hover:text-cyan-100">Forgot password?</Link>
        </div>
        <button type="submit" disabled={submitting} className="button-primary mt-2 w-full">
          {submitting ? "Signing you in..." : "Sign in"}
          {!submitting && <span aria-hidden="true">→</span>}
        </button>
      </form>
      <div className="my-6 flex items-center gap-3 text-xs text-slate-600">
        <span className="h-px flex-1 bg-white/[0.08]" />
        SECURE SIGN IN
        <span className="h-px flex-1 bg-white/[0.08]" />
      </div>
      <p className="text-center text-sm text-slate-400">
        New to DevBridge?{" "}
        <Link href={signupHref} className="font-semibold text-cyan-200 hover:text-cyan-100">Create your account</Link>
      </p>
    </AuthShell>
  );
}
