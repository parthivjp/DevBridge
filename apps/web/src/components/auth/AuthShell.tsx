import Link from "next/link";

const featureDelayClasses = ["animation-delay-100", "animation-delay-200", "animation-delay-300"];

export function AuthShell({ title, description, children }: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="DevBridge home">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-violet-300 font-black text-slate-950">D</span>
          <span className="font-bold tracking-tight">dev<span className="text-cyan-300">bridge</span></span>
        </Link>
        <Link href="/" className="text-sm text-slate-400 hover:text-white">Back to home <span aria-hidden="true">↗</span></Link>
      </nav>

      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-12 pt-5 sm:px-8 lg:min-h-[calc(100vh-76px)] lg:grid-cols-[1fr_0.85fr] lg:gap-20 lg:py-12">
        <section className="animate-enter hidden max-w-xl lg:block">
          <p className="eyebrow">Learn by building together</p>
          <h1 className="mt-5 text-5xl font-bold leading-[1.08] tracking-[-0.05em] xl:text-6xl">
            Your next step starts with <span className="gradient-text">a conversation.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-400">
            DevBridge brings your mentor, shared code, and ideas together in one focused space.
          </p>
          <div className="mt-9 space-y-3">
            {[
              ["01", "A private room for every session"],
              ["02", "Learn in a shared live editor"],
              ["03", "Keep code and conversation together"]
            ].map(([number, text], index) => (
              <div key={number} className={`glass-panel animate-enter flex items-center gap-4 rounded-2xl p-4 ${featureDelayClasses[index]}`}>
                <span className="font-mono text-xs text-cyan-300">{number}</span>
                <span className="text-sm text-slate-300">{text}</span>
              </div>
            ))}
          </div>
          <div className="animate-float mt-8 inline-flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-slate-900/70 p-4">
            <div className="flex -space-x-2">
              <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-slate-900 bg-cyan-300 text-xs font-bold text-slate-950">M</span>
              <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-slate-900 bg-violet-300 text-xs font-bold text-slate-950">S</span>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-200">One room. Two perspectives.</p>
              <p className="mt-0.5 text-[11px] text-slate-500">A better way to work through it.</p>
            </div>
          </div>
        </section>

        <section className="animate-enter animation-delay-100">
          <div className="glass-panel mx-auto w-full max-w-lg rounded-3xl p-6 sm:p-9">
            <div className="mb-7">
              <p className="eyebrow">Welcome to DevBridge</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
            </div>
            {children}
          </div>
          <p className="mt-6 text-center text-xs text-slate-600">Private by design <span className="mx-2 text-slate-700">•</span> Built for learning together</p>
        </section>
      </div>
    </main>
  );
}
