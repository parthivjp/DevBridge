import Link from "next/link";
import { createSupabaseServerClient } from "../../lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("role, display_name").eq("id", user.id).maybeSingle()
    : { data: null };

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-cyan-400">{profile?.role ?? "Member"}</p>
          <h1 className="mt-1 text-3xl font-bold">Welcome{profile?.display_name ? `, ${profile.display_name}` : ""}</h1>
        </div>
        {profile?.role === "mentor" && (
          <button className="rounded-md bg-cyan-400 px-4 py-2 font-semibold text-zinc-950">Create session</button>
        )}
      </div>
      <section className="mt-10 rounded-lg border border-zinc-800 p-6">
        <h2 className="text-xl font-semibold">Sessions</h2>
        <p className="mt-2 text-zinc-400">No sessions yet.</p>
      </section>
    </main>
  );
}
