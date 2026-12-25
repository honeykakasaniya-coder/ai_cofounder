import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  BrainCircuit,
  CircleDollarSign,
  Database,
  LockKeyhole,
  Mail,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
  Send,
  BellRing,
} from "lucide-react";
import { HomeHeaderActions } from "@/components/HomeActions";
import DashboardPreview from "@/components/DashboardPreview";
import LandingCurrencyAmount from "@/components/LandingCurrencyAmount";
import PricingSection from "@/components/PricingSection";

const pillars = [
  {
    icon: BadgeCheck,
    title: "One Store Command Center",
    description:
      "See sales and marketing performance at a glance, with a clear view of what is working and what needs attention.",
    number: "01",
  },
  {
    icon: BrainCircuit,
    title: "AI-Powered Recommendations",
    description:
      "Get practical next steps for your store, understand the expected impact, and decide what to put into action.",
    number: "02",
  },
  {
    icon: Send,
    title: "A NetBrief Assistant That Listens",
    description:
      "Talk through your priorities by chat or voice and get focused support for the day-to-day work of growing.",
    number: "03",
  },
];

const trustItems = [
  { icon: Database, label: "Read-Only Store Sync" },
  { icon: LockKeyhole, label: "256-Bit Bank-Grade Encryption" },
  { icon: ShieldCheck, label: "Official Amazon & Shopify API Compliant" },
  { icon: UserRoundCheck, label: "Your Data Never Trains Public AI" },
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
            aria-label="NetBrief home"
          >
            NetBrief
          </Link>
          <div className="flex items-center gap-3">
            <a
              href="#pricing"
              className="hidden rounded-full px-3 py-2 text-sm font-medium text-zinc-300 transition-colors hover:text-white sm:inline-block"
            >
              Pricing
            </a>
            <a
              href="https://wa.me"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden rounded-full px-3 py-2 text-sm font-medium text-emerald-400 transition-colors hover:text-emerald-300 sm:inline-block"
            >
              WhatsApp
            </a>
            <HomeHeaderActions />
          </div>
        </nav>
      </header>

      <main>
        <section className="relative mx-auto flex min-h-[590px] max-w-5xl flex-col items-center justify-center overflow-hidden px-6 pt-20 pb-24 text-center sm:min-h-[620px]">
          <div className="pointer-events-none absolute left-1/2 top-1/2 -z-0 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/[0.08] blur-3xl" />
          <div className="relative z-10">
            <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-zinc-700/80 bg-zinc-900/60 px-3.5 py-1.5 text-xs font-medium tracking-wide text-zinc-300">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-emerald-400" />
              Your True Profit
            </div>
            <h1 className="mx-auto max-w-4xl text-4xl font-bold tracking-tight text-black sm:text-6xl md:text-7xl">
              <span className="mb-2 block whitespace-nowrap text-xl font-semibold text-black sm:text-2xl md:text-3xl">
                Get Your Store a Co-Founder.
              </span>
              <span className="mt-2 block bg-gradient-to-r from-emerald-300 to-teal-500 bg-clip-text text-transparent">
                Your One-Desk Operator.
              </span>
            </h1>
            <p className="mx-auto mt-7 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg sm:leading-8">
              See what you really earn after ads, fees, and refunds. Get clear,
              practical next steps to grow your store with confidence.
            </p>
            <div className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-400 px-6 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-300 sm:w-auto"
              >
                Connect Your Store
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Link
                href="/demo"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-zinc-700 bg-zinc-950/40 px-6 py-3 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white sm:w-auto"
              >
                Try 1-Click Live Demo
                <ArrowDown aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
            <p className="mt-6 text-xs text-zinc-500">
              Read-only connection. Your store stays in your control.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="how-it-works-steps-heading"
          className="mx-auto max-w-6xl px-6 pb-12 sm:pb-16"
        >
          <h2
            id="how-it-works-steps-heading"
            className="mb-5 text-center text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
          >
            How It Works
          </h2>
          <ol className="grid gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 sm:grid-cols-3 sm:gap-0 sm:p-5">
            {[
              "Connect Store in 60s",
              "Add Product Costs",
              "Get Daily AI Profit Alerts",
            ].map((step, index) => (
              <li
                key={step}
                className="flex items-center gap-3 text-sm font-medium text-zinc-200 sm:justify-center sm:px-3"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-500/25 bg-emerald-500/10 text-xs font-semibold text-emerald-300">
                  {index + 1}
                </span>
                <span>{step}</span>
                {index < 2 && (
                  <ArrowRight
                    aria-hidden="true"
                    className="ml-auto h-4 w-4 text-zinc-600 sm:hidden"
                  />
                )}
                {index < 2 && (
                  <ArrowRight
                    aria-hidden="true"
                    className="hidden h-4 w-4 text-zinc-600 sm:block"
                  />
                )}
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-label="Security and privacy"
          className="border-y border-zinc-800/70 bg-zinc-900/30"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-4 px-6 py-5 sm:grid-cols-4 sm:py-6">
            {trustItems.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center justify-center gap-2.5 text-center text-xs font-medium leading-5 text-zinc-400 sm:text-sm"
              >
                <Icon
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-emerald-400/80"
                  strokeWidth={1.8}
                />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        <DashboardPreview />

        <section
          id="how-it-works"
          aria-labelledby="pillars-heading"
          className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-24 sm:pb-28"
        >
          <div className="mb-10 flex flex-col gap-3 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Built for the work behind every sale
              </p>
              <h2
                id="pillars-heading"
                className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                Clarity for your next move.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-zinc-400">
              A practical partner for store owners who want to make better
              decisions and move with confidence.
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

        <section
          aria-labelledby="morning-digest-heading"
          className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-24 sm:pb-28 lg:grid-cols-2 lg:gap-16"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Morning Profit Digest
            </p>
            <h2
              id="morning-digest-heading"
              className="mt-3 max-w-xl text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              Wake Up to Your True Numbers at 8:00 AM
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
              Start every day with the store signals that matter, delivered
              straight to WhatsApp or Email.
            </p>
            <ul className="mt-8 space-y-5">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                  <CircleDollarSign aria-hidden="true" className="h-4 w-4" />
                </span>
                <span className="text-sm leading-6 text-zinc-300">
                  See daily net profit after ad spend, fees, and refunds.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-300">
                  <BellRing aria-hidden="true" className="h-4 w-4" />
                </span>
                <span className="text-sm leading-6 text-zinc-300">
                  Catch ad-waste alerts before another day of spend slips away.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/20 bg-sky-500/10 text-sky-300">
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </span>
                <span className="text-sm leading-6 text-zinc-300">
                  Spot top-performing SKUs and know what to scale next.
                </span>
              </li>
            </ul>
            <div className="mt-7 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs font-medium text-zinc-300">
                <MessageCircle aria-hidden="true" className="h-3.5 w-3.5 text-emerald-400" />
                WhatsApp
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs font-medium text-zinc-300">
                <Mail aria-hidden="true" className="h-3.5 w-3.5 text-emerald-400" />
                Email
              </span>
            </div>
          </div>

          <div className="mx-auto w-full max-w-md rounded-3xl border border-zinc-800 bg-[#101012] p-3 shadow-[0_28px_90px_-40px_rgba(16,185,129,0.3)] sm:p-4">
            <div className="flex items-center gap-3 border-b border-zinc-800/80 px-2 pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                <MessageCircle aria-hidden="true" className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">NetBrief</p>
                <p className="mt-0.5 text-xs text-zinc-500">Daily store update</p>
              </div>
              <span className="ml-auto rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-medium text-emerald-300">
                WhatsApp
              </span>
            </div>
            <div className="px-1 pt-4 sm:px-2">
              <div className="rounded-2xl rounded-tl-sm border border-zinc-800 bg-zinc-900/80 p-4 sm:p-5">
                <p className="text-xs font-semibold text-zinc-200">
                  8:00 AM <span className="text-zinc-500">•</span>{" "}
                  NetBrief Daily Digest
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">Yesterday at a glance</p>
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between gap-4 text-sm">
                    <span className="text-zinc-400">Yesterday&apos;s Revenue</span>
                    <span className="font-medium tabular-nums text-zinc-100">
                      <LandingCurrencyAmount kind="yesterdayRevenue" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 text-sm">
                    <span className="text-zinc-400">Ad Spend</span>
                    <span className="font-medium tabular-nums text-zinc-100">
                      <LandingCurrencyAmount kind="adSpend" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-zinc-800 pt-3 text-sm">
                    <span className="font-medium text-zinc-200">True Net Profit</span>
                    <span className="font-semibold tabular-nums text-emerald-300">
                      <LandingCurrencyAmount kind="netProfit" />
                    </span>
                  </div>
                </div>
                <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/[0.07] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    1 urgent SKU alert
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-zinc-300">
                    SKU #04 ad spend is up 35% with 0 conversions.
                  </p>
                </div>
                <Link
                  href="/demo"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 transition-colors hover:text-emerald-200"
                >
                  View Full Breakdown in Dashboard
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <PricingSection />
      </main>

      <footer className="border-t border-zinc-900">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-7 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 NetBrief. All rights reserved.</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link
              href="/calculator"
              className="text-emerald-400 hover:underline"
            >
              Free True Profit Margin Calculator
            </Link>
            <Link href="/privacy" className="hover:text-zinc-300 hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-zinc-300 hover:underline">
              Terms of Service
            </Link>
            <a
              href="mailto:honey.kakasaniya@gmail.com"
              className="hover:text-zinc-300 hover:underline"
            >
              Contact / Support
            </a>
            <a
              href="https://wa.me"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 hover:underline"
            >
              Chat on WhatsApp
            </a>
            <span>Built for founders who are ready to grow.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
                  