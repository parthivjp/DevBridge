"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { loginSchema } from "@devbridge/shared";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError("Enter a valid email and password.");
      return;
    }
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
    router.push("/dashboard");
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-3xl font-bold">Log in</h1>
      {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm">Email
          <input type="email" className="mt-2 w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="block text-sm">Password
          <input type="password" className="mt-2 w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <button type="submit" className="w-full rounded bg-cyan-400 px-4 py-3 font-semibold text-zinc-950">Log in</button>
      </form>
    </main>
  );
}
