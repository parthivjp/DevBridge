"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";
import { signupSchema } from "@devbridge/shared";
import { AuthShell } from "../../components/auth/AuthShell";
import { PasswordField } from "../../components/auth/PasswordField";
import { getAuthCallbackUrl } from "../../lib/authRedirect";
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
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    setReturnTo(safeReturnPath(new URLSearchParams(window.location.search).get("next"), window.location.origin));
  }, []);

  useEffect(() => {
    if (resendCooldown === 0) return;
    const timer = window.setTimeout(() => setResendCooldown((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  function reportAuthError(action: "signup" | "resend", authError: { code?: string; message: string; status?: number }) {
    console.error(`[auth:${action}] Supabase Auth request failed`, {
      code: authError.code ?? "unknown",
      status: authError.status ?? null,
      message: authError.message
    });
  }

  function isRateLimited(authError: { code?: string; message: string; status?: number }) {
    return authError.status === 429
      || `${authError.code ?? ""} ${authError.message}`.toLowerCase().replace(/[_-]/g, " ").includes("rate limit");
  }

  function isEmailDeliveryFailure(authError: { code?: string; message: string }) {
    const details = `${authError.code ?? ""} ${authError.message}`.toLowerCase();
    return ["smtp", "sending confirmation email", "error sending email", "email provider"]
      .some((part) => details.includes(part));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setConfirmationPending(false);
    const parsed = signupSchema.safeParse({ email, password, role, displayName });
    if (!parsed.success) {
      setError("Use a valid name, email, and a strong password with uppercase, lowercase, and a number.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const destination = safeReturnPath(new URLSearchParams(window.location.search).get("next"), window.location.origin);
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: { role: parsed.data.role, display_name: parsed.data.displayName },
          emailRedirectTo: getAuthCallbackUrl(destination, window.location.origin)
        }
      });
      if (signUpError) {
        reportAuthError("signup", signUpError);
        if (isRateLimited(signUpError)) {
          setError("Too many confirmation emails were requested. Wait a few minutes before trying again.");
        } else if (isEmailDeliveryFailure(signUpError)) {
          setError("We couldn't send the confirmation email. Please try again later.");
          setConfirmationPending(Boolean(data.user && !data.session));
          if (data.user && !data.session) {
            setNotice("If this address is eligible for signup, you can request a confirmation email below.");
          }
        } else {
          setError("We couldn't complete signup. Check your details and try again. If the problem continues, contact support.");
        }
        return;
      }
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setNotice("If this address has a pending signup, you can request a confirmation email. If you already have an account, try signing in.");
        setConfirmationPending(true);
        return;
      }
      if (!data.user) {
        setError("We couldn't complete signup. Please try again.");
        return;
      }
      if (!data.session) {
        setNotice("If this address is eligible for signup, a confirmation email will be sent. Check your inbox and spam folder.");
        setConfirmationPending(true);
        return;
      }
      router.push(destination ?? "/dashboard");
    } catch (signupFailure) {
      console.error("[auth:signup] Signup request could not be completed", {
        name: signupFailure instanceof Error ? signupFailure.name : "UnknownError"
      });
      setError("We couldn't reach the account service. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function resendConfirmation() {
    if (resending || resendCooldown > 0) return;
    setError("");
    setResending(true);
    setResendCooldown(60);
    try {
      const supabase = createSupabaseBrowserClient();
      const destination = safeReturnPath(new URLSearchParams(window.location.search).get("next"), window.location.origin);
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: getAuthCallbackUrl(destination, window.location.origin) }
      });
      if (resendError) {
        reportAuthError("resend", resendError);
        setError(isRateLimited(resendError)
          ? "Too many confirmation emails were requested. Wait a few minutes before trying again."
          : isEmailDeliveryFailure(resendError)
            ? "We couldn't send the confirmation email. Please try again later."
            : "If this address is eligible for a confirmation email, it will be sent. Check your inbox and spam folder.");
        return;
      }
      setNotice("If this address is eligible for a confirmation email, it will be sent. Check your inbox and spam folder.");
    } catch (resendFailure) {
      console.error("[auth:resend] Resend request could not be completed", {
        name: resendFailure instanceof Error ? resendFailure.name : "UnknownError"
      });
      setError("We couldn't reach the email service. Please try again later.");
    } finally {
      setResending(false);
    }
  }

  const loginHref = returnTo ? `/login?${new URLSearchParams({ next: returnTo }).toString()}` : "/login";
  const resetPasswordHref = returnTo ? `/forgot-password?${new URLSearchParams({ next: returnTo }).toString()}` : "/forgot-password";

  return (
    <AuthShell title="Create your account" description="Choose your role and create a space to learn, share, and build.">
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">{error}</p>}
      {notice && (
        <div role="status" className="mb-5 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.07] px-4 py-3 text-sm text-emerald-100">
          <p>{notice}</p>
          <p className="mt-2 text-emerald-100/70">
            After confirming your email, <Link href={loginHref} className="font-semibold underline underline-offset-4">log in</Link>.
            {" "}If no email arrives, try to <Link href={loginHref} className="font-semibold underline underline-offset-4">sign in</Link> or <Link href={resetPasswordHref} className="font-semibold underline underline-offset-4">reset your password</Link>.
          </p>
          {confirmationPending && (
            <button
              type="button"
              onClick={resendConfirmation}
              disabled={resending || resendCooldown > 0}
              className="mt-4 text-sm font-semibold text-cyan-200 underline underline-offset-4 hover:text-cyan-100 disabled:opacity-60"
            >
              {resending ? "Sending confirmation email..." : resendCooldown > 0 ? `Resend available in ${resendCooldown}s` : "Resend confirmation email"}
            </button>
          )}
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
        <PasswordField
          id="signup-password"
          label="Password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          value={password}
          onChange={setPassword}
        />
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
