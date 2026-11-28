import Link from "next/link";
import { ArrowDown, ArrowRight, BadgeCheck, BrainCircuit, Send } from "lucide-react";

const pillars = [
  {
    icon: BadgeCheck,
    title: "Verified Proof of Work",
    description:
      "Meet founders who have shipped real products. Every profile is grounded in demonstrated work, not just a pitch.",
    number: "01",
  },
  {
    icon: BrainCircuit,
    title: "AI Compatibility Scoring",
    description:
      "Go beyond job titles. Our matching looks at complementary skills, working styles, ambition, and startup goals.",
    number: "02",
  },
  {
    icon: Send,
    title: "Zero-Noise Intro Requests",
    description:
      "Spend less time in an endless inbox. Get thoughtful, relevant introductions with clear mutual intent.",
    number: "03",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-800/40 via-[#09090B] to-[#09090B] text-zinc-400">
      <header className="sticky top-0 z-10 border-b border-zinc-800/80 bg-[#09090B]/80 backdrop-blur-md">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6"
        >
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-white"
            aria-label="CoFounder.ai home"
          >
            CoFounder<span className="text-zinc-500">.ai</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/onboarding"
              className="rounded-full px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:text-white"
            >
              Sign In
            </Link>
            <Link
              href="/onboarding"
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
            >
              Apply
            </Link>
          </div>
        </nav>
      </header>

      <main>
        <section className="mx-auto flex min-h-[620px] max-w-5xl flex-col items-center justify-center px-6 py-24 text-center sm:min-h-[680px]">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-zinc-700/80 bg-zinc-900/60 px-3.5 py-1.5 text-xs font-medium tracking-wide text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            AI-Vetted Startup Matching
          </div>
          <h1 className="max-w-4xl text-4xl font-bold tracking-tight text-white sm:text-6xl md:text-7xl">
            Find Your AI-Vetted
            <span className="mt-2 block text-zinc-400">Co-Founder</span>
          </h1>
          <p className="mt-7 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg sm:leading-8">
            Build with someone who complements your ambition. We curate founder
            matches using verified proof of work, working styles, and what you
            want to build next.
          </p>
          <div className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <Link
              href="/onboarding"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 sm:w-auto"
            >
              Apply / Sign In
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-zinc-700 bg-zinc-950/40 px-6 py-3 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white sm:w-auto"
            >
              How It Works
              <ArrowDown aria-hidden="true" className="h-4 w-4" />
            </a>
          </div>
          <p className="mt-6 text-xs text-zinc-500">
            A more intentional way to find your person to build with.
          </p>
        </section>

        <section
          id="how-it-works"
          aria-labelledby="pillars-heading"
          className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-24 sm:pb-32"
        >
          <div className="mb-10 flex flex-col gap-3 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Built for the right kind of match
              </p>
              <h2
                id="pillars-heading"
                className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                Less swiping. More building.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-zinc-400">
              A thoughtful process that puts substance, alignment, and mutual
              intent first.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {pillars.map(({ icon: Icon, title, description, number }) => (
              <article
                key={title}
                className="group rounded-2xl border border-zinc-800 bg-[#111113] p-6 transition-all hover:border-zinc-600 sm:p-7"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-200">
                    <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.7} />
                  </div>
                  <span className="text-xs font-medium tracking-widest text-zinc-600">
                    {number}
                  </span>
                </div>
                <h3 className="mt-8 text-lg font-bold tracking-tight text-white">
                  {title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-zinc-400">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-900">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-7 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 CoFounder.ai. All rights reserved.</span>
          <span>Built for people who are ready to build.</span>
        </div>
      </footer>
    </div>
  );
}
