import Link from "next/link";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { DashboardClient } from "../../components/session/DashboardClient";

function DashboardNotice({ title, message }: { title: string; message: string }) {
  return (
    <main className="min-h-screen px-5 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="mb-8 inline-flex items-center gap-3 text-sm text-slate-400 hover:text-white">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-violet-300 font-black text-slate-950">D</span>
          <span>dev<span className="text-cyan-300">bridge</span></span>
        </Link>
        <section className="glass-panel animate-enter rounded-3xl p-7 sm:p-10">
          <p className="eyebrow">Workspace setup</p>
          <h1 className="mt-3 text-2xl font-bold">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">{message}</p>
          <Link href="/" className="button-secondary mt-6">Back to home <span aria-hidden="true">→</span></Link>
        </section>
      </div>
    </main>
  );
}

export default async function DashboardPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return <DashboardNotice title="Supabase setup required" message="Add the project URL and public anon key to apps/web/.env.local, then restart the app." />;
  }
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("role, display_name").eq("id", user.id).maybeSingle()
    : { data: null };

  if (profile?.role !== "mentor" && profile?.role !== "student") {
    return <DashboardNotice title="Profile unavailable" message="Log out and complete signup again to create your mentor or student profile." />;
  }
  return <DashboardClient role={profile.role} displayName={profile.display_name} />;
}
