import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl items-center px-6">
      <section className="max-w-2xl">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.25em] text-cyan-400">DevBridge</p>
        <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">Private, live coding mentorship.</h1>
        <p className="mt-6 text-lg text-zinc-300">
          Create a private session, collaborate in a shared editor, chat, and connect face to face.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/login" className="rounded-md bg-cyan-400 px-5 py-3 font-semibold text-zinc-950">Log in</Link>
          <Link href="/signup" className="rounded-md border border-zinc-700 px-5 py-3 font-semibold">Sign up</Link>
        </div>
      </section>
    </main>
  );
}
