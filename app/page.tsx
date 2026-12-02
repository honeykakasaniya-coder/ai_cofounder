import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  BrainCircuit,
  Send,
} from "lucide-react";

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
    title: "A Co-Founder Who Listens",
    description:
      "Talk through your priorities by chat or voice and get focused support for the day-to-day work of growing.",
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
              Dashboard
            </Link>
            <Link
              href="/onboarding"
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
            >
              Get started
            </Link>
          </div>
        </nav>
      </header>

      <main>
        <section className="mx-auto flex min-h-[620px] max-w-5xl flex-col items-center justify-center px-6 py-24 text-center sm:min-h-[680px]">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-zinc-700/80 bg-zinc-900/60 px-3.5 py-1.5 text-xs font-medium tracking-wide text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Your AI co-founder for ecommerce
          </div>
          <h1 className="max-w-4xl text-4xl font-bold tracking-tight text-white sm:text-6xl md:text-7xl">
            Run your store with
            <span className="mt-2 block text-zinc-400">an AI co-founder.</span>
          </h1>
          <p className="mt-7 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg sm:leading-8">
            Bring sales, marketing, and operations into one command center.
            Get grounded recommendations, then stay in control of every change.
          </p>
          <div className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <Link
              href="/onboarding"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 sm:w-auto"
            >
              Connect your store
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
            Start with a demo store or connect your ecommerce platform.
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
      </main>

      <footer className="border-t border-zinc-900">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-7 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 CoFounder.ai. All rights reserved.</span>
          <span>Built for founders who are ready to grow.</span>
        </div>
      </footer>
    </div>
  );
}
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  BrainCircuit,
  Check,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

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
    title: "A Co-Founder Who Listens",
    description:
      "Talk through your priorities by chat or voice and get focused support for the day-to-day work of growing.",
    number: "03",
  },
];

const plans = [
  {
    name: "Starter",
    badge: "Always Free",
    price: "₹0",
    period: "/month",
    note: "No payment method required",
    description: "Test your store and explore basic AI insights.",
    features: [
      "1 Connected Store (Shopify, WooCommerce, Amazon)",
      "15 AI Co-Founder messages / month",
      "Basic store overview",
    ],
    cta: "Start Free",
    href: "/onboarding",
    highlighted: false,
  },
  {
    name: "Growth",
    badge: "1st Month ₹0 Free Trial",
    price: "₹999",
    period: "/month after trial",
    note: "₹0 today • Auto-debits ₹999 after 30 days unless canceled",
    description: "Unlimited AI Co-Founder chat, voice, and WhatsApp sync.",
    features: [
      "First 30 days completely free (₹0 today)",
      "Up to 3 Connected Stores",
      "Unlimited AI Co-Founder Chat & Voice",
      "WhatsApp Store Alerts & Co-Founder Sync",
    ],
    cta: "Start 1-Month Free Trial",
    href: "/onboarding",
    highlighted: true,
  },
  {
    name: "Scale",
    badge: "1st Month ₹0 Free Trial",
    price: "₹2,499",
    period: "/month after trial",
    note: "₹0 today • Auto-debits ₹2,499 after 30 days unless canceled",
    description: "Full store automation and priority AI strategy.",
    features: [
      "First 30 days completely free (₹0 today)",
      "Unlimited Stores & Team Members",
      "Automated Marketing & Profit Audits",
      "Priority WhatsApp AI Co-Founder Hotline",
    ],
    cta: "Start 1-Month Free Trial",
    href: "/onboarding",
    highlighted: false,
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
            <Link
              href="/onboarding"
              className="rounded-full px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:text-white"
            >
              Dashboard
            </Link>
            <Link
              href="/onboarding"
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
            >
              Get started
            </Link>
          </div>
        </nav>
      </header>

      <main>
        <section className="mx-auto flex min-h-[620px] max-w-5xl flex-col items-center justify-center px-6 py-24 text-center sm:min-h-[680px]">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-zinc-700/80 bg-zinc-900/60 px-3.5 py-1.5 text-xs font-medium tracking-wide text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Your AI co-founder for ecommerce
          </div>
          <h1 className="max-w-4xl text-4xl font-bold tracking-tight text-white sm:text-6xl md:text-7xl">
            Run your store with
            <span className="mt-2 block text-zinc-400">an AI co-founder.</span>
          </h1>
          <p className="mt-7 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg sm:leading-8">
            Bring sales, marketing, and operations into one command center.
            Get grounded recommendations, then stay in control of every change.
          </p>
          <div className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <Link
              href="/onboarding"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 sm:w-auto"
            >
              Connect your store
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
            Start with a demo store or connect your ecommerce platform.
          </p>
        </section>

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
          id="pricing"
          aria-labelledby="pricing-heading"
          className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-24 sm:pb-32"
        >
          <div className="mb-12 text-center">
            <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" /> First Month Free on Paid Plans
            </div>
            <h2
              id="pricing-heading"
              className="text-2xl font-bold tracking-tight text-white sm:text-4xl"
            >
              Try Growth or Scale free for 30 days.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
              Authorize your UPI AutoPay or card mandate today for ₹0. You will
              receive a reminder before Day 30 to cancel anytime, or your plan
              continues automatically.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {plans.map((plan) => (
              <article
                key={plan.name}
                className={`flex flex-col justify-between rounded-2xl border p-6 sm:p-7 ${
                  plan.highlighted
                    ? "border-emerald-500/80 bg-zinc-900/80"
                    : "border-zinc-800 bg-[#111113]"
                }`}
              >
                <div></div>