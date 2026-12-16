"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";
import { signupSchema } from "@devbridge/shared";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"mentor" | "student">("student");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const parsed = signupSchema.safeParse({ email, password, role, displayName });
    if (!parsed.success) {
      setError("Use a valid name, email, and a strong password with uppercase, lowercase, and a number.");
      return;
    }
    const supabase = createSupabaseBrowserClient();
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { data: { role: parsed.data.role, display_name: parsed.data.displayName } }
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
    router.push("/dashboard");
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-3xl font-bold">Create account</h1>
      {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
      {notice && <p role="status" className="mt-4 text-sm text-green-400">{notice}</p>}
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm">Display name
          <input className="mt-2 w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        </label>
        <label className="block text-sm">Email
          <input type="email" className="mt-2 w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="block text-sm">Password
          <input type="password" className="mt-2 w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <fieldset>
          <legend className="text-sm">Role</legend>
          <div className="mt-2 flex gap-4">
            {(["mentor", "student"] as const).map((option) => (
              <label key={option} className="flex items-center gap-2">
                <input type="radio" name="role" value={option} checked={role === option} onChange={() => setRole(option)} />
                {option}
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="w-full rounded bg-cyan-400 px-4 py-3 font-semibold text-zinc-950">Create account</button>
      </form>
    </main>
  );
}
