import { createSupabaseServerClient } from "../../lib/supabase/server";
import { DashboardClient } from "../../components/session/DashboardClient";

export default async function DashboardPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="text-3xl font-bold">Supabase setup required</h1>
        <p className="mt-3 text-zinc-400">Add the project URL and public anon key to apps/web/.env.local, then restart the app.</p>
      </main>
    );
  }
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("role, display_name").eq("id", user.id).maybeSingle()
    : { data: null };

  if (profile?.role !== "mentor" && profile?.role !== "student") {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="text-3xl font-bold">Profile unavailable</h1>
        <p className="mt-3 text-zinc-400">Log out and complete signup again.</p>
      </main>
    );
  }
  return <DashboardClient role={profile.role} displayName={profile.display_name} />;
}
