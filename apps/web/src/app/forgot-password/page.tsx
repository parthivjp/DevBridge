"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthShell } from "../../components/auth/AuthShell";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";
import { getAuthCallbackUrl } from "../../lib/authRedirect";
import { safeReturnPath } from "../../lib/navigation";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const currentOrigin = window.location.origin;
      const next = safeReturnPath(new URLSearchParams(window.location.search).get("next"), currentOrigin);
      const resetDestination = new URL("/reset-password", currentOrigin);
      if (next) resetDestination.searchParams.set("next", next);
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: getAuthCallbackUrl(`${resetDestination.pathname}${resetDestination.search}`, currentOrigin)
      });
      if (resetError) {
        console.error("[auth:password-reset-request] Supabase Auth request failed", {
          code: resetError.code ?? "unknown",
          status: resetError.status ?? null,
          message: resetError.message
        });
        setError(resetError.status === 429
          ? "Too many requests. Wait a little while before trying again."
          : "We couldn't process that request right now. Please try again later.");
        return;
      }
      setNotice("If an account is eligible for password reset, instructions will be sent to that email address.");
    } catch (failure) {
      console.error("[auth:password-reset-request] Request could not be completed", {
        name: failure instanceof Error ? failure.name : "UnknownError"
      });
      setError("We couldn't reach the account service. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell title="Reset your password" description="We’ll send a secure reset link if the address is eligible.">
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">{error}</p>}
      {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.07] px-4 py-3 text-sm text-emerald-100">{notice}</p>}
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
        <button type="submit" disabled={submitting} className="button-primary w-full">
          {submitting ? "Sending request..." : "Send reset link"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        Remember your password? <Link href="/login" className="font-semibold text-cyan-200 hover:text-cyan-100">Sign in</Link>
      </p>
    </AuthShell>
  );
}
