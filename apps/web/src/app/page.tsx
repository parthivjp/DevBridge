import Link from "next/link";

const features = [
  {
    number: "01",
    title: "Build side by side",
    description: "A shared editor keeps both people in the same flow, with live updates and a language-aware workspace."
  },
  {
    number: "02",
    title: "Make every minute count",
    description: "Keep the conversation, camera, and code together in one private mentoring room."
  },
  {
    number: "03",
    title: "Simple session flow",
    description: "Mentors create a room, invite a student, and start when everyone is ready."
  }
];
const featureDelayClasses = ["animation-delay-100", "animation-delay-200", "animation-delay-300"];

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="DevBridge home">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-violet-300 text-lg font-black text-slate-950 shadow-lg shadow-cyan-500/10">D</span>
          <span className="text-lg font-bold tracking-tight">dev<span className="text-cyan-300">bridge</span></span>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/login" className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:text-white">Log in</Link>
          <Link href="/signup" className="button-primary !rounded-xl !px-4 !py-2 text-sm">Get started <span aria-hidden="true">→</span></Link>
        </div>
      </nav>

      <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-24 pt-12 sm:px-8 sm:pt-20 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16 lg:pb-32">
        <div className="animate-enter">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-cyan-300/15 bg-cyan-300/[0.06] px-3 py-1.5 text-xs font-medium text-cyan-100">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300" />
            A better place to learn by building
          </div>
          <h1 className="max-w-3xl text-5xl font-bold leading-[1.06] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
            Great ideas grow <span className="gradient-text">together.</span>
          </h1>
          <p className="mt-7 max-w-xl text-base leading-7 text-slate-400 sm:text-lg sm:leading-8">
            A private, focused space for mentors and students to code, talk through ideas, and make progress in real time.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/signup" className="button-primary">Start mentoring <span aria-hidden="true">↗</span></Link>
            <Link href="/login" className="button-secondary">I have an account</Link>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-slate-500">
            <span className="flex items-center gap-2"><span className="text-cyan-300">✦</span> Private 1:1 rooms</span>
            <span className="flex items-center gap-2"><span className="text-cyan-300">✦</span> Live shared editor</span>
            <span className="flex items-center gap-2"><span className="text-cyan-300">✦</span> No setup for students</span>
          </div>
        </div>

        <div className="relative animate-enter animation-delay-200">
          <div aria-hidden="true" className="animate-glow absolute -inset-8 rounded-full bg-gradient-to-r from-cyan-500/10 via-blue-500/10 to-violet-500/10 blur-3xl" />
          <div className="glass-panel animate-float relative overflow-hidden rounded-3xl p-3 sm:p-4">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-3 pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-300/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-300/80" />
                <span className="ml-3 text-xs text-slate-500">mentoring-room / main.ts</span>
              </div>
              <span className="rounded-full border border-emerald-300/15 bg-emerald-300/[0.07] px-2.5 py-1 text-[10px] font-medium text-emerald-200">● LIVE</span>
            </div>
            <div className="grid min-h-[330px] grid-cols-[1fr_0.62fr] gap-3 pt-3 sm:min-h-[380px]">
              <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#090d16]">
                <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                  <span className="text-xs font-medium text-slate-300">Shared editor</span>
                  <span className="text-[10px] text-slate-500">TypeScript</span>
                </div>
                <div className="space-y-3 px-4 py-5 font-mono text-[11px] leading-6 sm:text-xs">
                  <p><span className="mr-4 text-slate-600">1</span><span className="text-violet-300">function</span> <span className="text-cyan-200">buildSomething</span>() {"{"}</p>
                  <p><span className="mr-4 text-slate-600">2</span>  <span className="text-violet-300">const</span> idea = <span className="text-amber-200">&quot;your next big thing&quot;</span>;</p>
                  <p><span className="mr-4 text-slate-600">3</span></p>
                  <p><span className="mr-4 text-slate-600">4</span>  <span className="text-violet-300">return</span> {"{"}</p>
                  <p><span className="mr-4 text-slate-600">5</span>    idea,</p>
                  <p><span className="mr-4 text-slate-600">6</span>    feedback: <span className="text-emerald-300">true</span>,</p>
                  <p><span className="mr-4 text-slate-600">7</span>    progress: <span className="text-emerald-300">"together"</span></p>
                  <p><span className="mr-4 text-slate-600">8</span>  {"};"}</p>
                  <p><span className="mr-4 text-slate-600">9</span>{"}"}</p>
                  <div className="ml-9 mt-5 w-32 rounded-md border border-violet-300/20 bg-violet-300/[0.08] px-2 py-1 text-[10px] text-violet-200">Mentor is editing</div>
                </div>
              </div>
              <div className="flex flex-col gap-3">
                <div className="flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0c111c] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-300">Session chat</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  </div>
                  <div className="space-y-3 text-[10px] leading-4">
                    <p className="max-w-[90%] rounded-xl rounded-tl-sm bg-slate-800/80 p-2 text-slate-300">Let&apos;s break this into smaller steps.</p>
                    <p className="ml-auto max-w-[90%] rounded-xl rounded-tr-sm bg-cyan-300/10 p-2 text-cyan-100">That makes sense!</p>
                  </div>
                  <div className="rounded-lg border border-white/[0.07] px-2 py-1.5 text-[9px] text-slate-600">Message your mentor...</div>
                </div>
                <div className="relative flex min-h-24 items-end overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-slate-800 to-slate-950 p-3">
                  <div aria-hidden="true" className="absolute right-4 top-3 h-12 w-12 rounded-full bg-cyan-200/20 blur-xl" />
                  <span className="relative text-[10px] font-medium text-white">Face-to-face, built in</span>
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-[10px] text-slate-500">
              <span>Changes synced</span>
              <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Your room is private</span>
            </div>
          </div>
          <div className="absolute -bottom-5 -left-5 hidden rounded-2xl border border-white/10 bg-slate-900/90 px-4 py-3 shadow-2xl sm:block">
            <p className="text-[10px] uppercase tracking-widest text-slate-500">The best way to learn</p>
            <p className="mt-1 text-sm font-semibold text-slate-200">Build it. Ask. Grow.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8 lg:pb-28">
        <div className="mb-8 max-w-xl animate-enter">
          <p className="eyebrow">Everything in one room</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Less juggling. More learning.</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {features.map((feature, index) => (
            <article key={feature.number} className={`glass-panel animate-enter rounded-2xl p-6 ${featureDelayClasses[index]}`}>
              <p className="font-mono text-xs text-cyan-300/70">{feature.number}</p>
              <h3 className="mt-5 text-lg font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t border-white/[0.07]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>DevBridge — make progress, together.</span>
          <span>Private one-to-one coding mentorship</span>
        </div>
      </footer>
    </main>
  );
}
