"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signupSchema } from "@devbridge/shared";
import { AuthShell } from "../../components/auth/AuthShell";
import { PasswordField } from "../../components/auth/PasswordField";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";
import { safeReturnPath } from "../../lib/navigation";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) {
          console.error("[auth:password-reset-session] Supabase Auth request failed", {
            code: sessionError.code ?? "unknown",
            status: sessionError.status ?? null,
            message: sessionError.message
          });
        }
        if (active) setHasSession(Boolean(data.session && !sessionError));
      } catch (failure) {
        console.error("[auth:password-reset-session] Session check could not be completed", {
          name: failure instanceof Error ? failure.name : "UnknownError"
        });
        if (active) setError("We couldn't verify the reset link. Request a new one and try again.");
      } finally {
        if (active) setCheckingSession(false);
      }
    })();
    return () => { active = false; };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }
    if (!signupSchema.shape.password.safeParse(password).success) {
      setError("Use at least 12 characters with uppercase and lowercase letters, and at least one number.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        console.error("[auth:password-reset] Supabase Auth request failed", {
          code: updateError.code ?? "unknown",
          status: updateError.status ?? null,
          message: updateError.message
        });
        const details = `${updateError.code ?? ""} ${updateError.message}`.toLowerCase();
        setError(details.includes("expired") || details.includes("session")
          ? "This reset link has expired or was already used. Request a new password reset link."
          : "We couldn't update your password. Check the password requirements and try again.");
        return;
      }

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        console.error("[auth:password-reset] Sign-out after password update failed", {
          code: signOutError.code ?? "unknown",
          status: signOutError.status ?? null,
          message: signOutError.message
        });
      }
      const next = safeReturnPath(new URLSearchParams(window.location.search).get("next"), window.location.origin);
      const loginUrl = new URL("/login", window.location.origin);
      loginUrl.searchParams.set("password_reset", "success");
      if (next) loginUrl.searchParams.set("next", next);
      router.replace(`${loginUrl.pathname}${loginUrl.search}`);
    } catch (failure) {
      console.error("[auth:password-reset] Password update could not be completed", {
        name: failure instanceof Error ? failure.name : "UnknownError"
      });
      setError("We couldn't reach the account service. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell title="Choose a new password" description="Set a strong password for your DevBridge account.">
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">{error}</p>}
      {checkingSession ? (
        <p role="status" className="text-sm text-slate-400">Verifying your reset link...</p>
      ) : hasSession ? (
        <form onSubmit={submit} className="space-y-5">
          <PasswordField
            id="new-password"
            label="New password"
            autoComplete="new-password"
            placeholder="Create a strong password"
            value={password}
            onChange={setPassword}
          />
          <PasswordField
            id="confirm-new-password"
            label="Confirm new password"
            autoComplete="new-password"
            placeholder="Enter the new password again"
            value={confirmPassword}
            onChange={setConfirmPassword}
          />
          <p className="-mt-2 text-xs text-slate-500">At least 12 characters, with uppercase and lowercase letters and a number.</p>
          <button type="submit" disabled={submitting} className="button-primary w-full">
            {submitting ? "Updating password..." : "Update password"}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <p role="status" className="text-sm leading-6 text-slate-300">
            This reset link is invalid, expired, or already used. Request a new one to continue.
          </p>
          <Link href="/forgot-password" className="button-primary w-full">Request a new reset link</Link>
        </div>
      )}
    </AuthShell>
  );
}
