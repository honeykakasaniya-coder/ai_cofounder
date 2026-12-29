"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
  Moon,
  Sun,
} from "lucide-react";
import { HomeHeaderActions } from "@/components/HomeActions";
import DashboardPreview from "@/components/DashboardPreview";
import PricingSection from "@/components/PricingSection";
import {
  formatLandingCurrency,
  getBrowserDefaultCurrency,
  type Currency,
} from "@/lib/currency";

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
  { icon: Database, label: "Start Read-Only · Optional 1-Click Ad Guard" },
  { icon: LockKeyhole, label: "256-Bit Bank-Grade Encryption" },
  { icon: ShieldCheck, label: "Official Amazon & Shopify API Compliant" },
  { icon: UserRoundCheck, label: "Your Data Never Trains Public AI" },
];

export default function Home() {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [currency, setCurrency] = useState<Currency>("INR");
  const [monthlyRevenue, setMonthlyRevenue] = useState(30000);
  const [monthlyAdSpend, setMonthlyAdSpend] = useState(6000);

  useEffect(() => {
    const darkMode = localStorage.getItem("netbrief-theme") === "dark";
    document.documentElement.classList.toggle("dark", darkMode);
    if (darkMode) {
      window.setTimeout(() => setIsDarkMode(true), 0);
    }

    const currencyTimer = window.setTimeout(() => {
      const requestedCurrency = new URLSearchParams(
        window.location.search,
      ).get("currency");
      setCurrency(
        requestedCurrency === "INR" || requestedCurrency === "USD"
          ? requestedCurrency
          : getBrowserDefaultCurrency(),
      );
      if (
        requestedCurrency === "INR" ||
        requestedCurrency === "USD" ||
        new URLSearchParams(window.location.search).has("checkout_plan")
      ) {
        window.history.replaceState(null, "", "/#pricing");
      }
    }, 0);
    return () => window.clearTimeout(currencyTimer);
  }, []);

  const toggleTheme = () => {
    const nextDarkMode = !isDarkMode;
    setIsDarkMode(nextDarkMode);
    document.documentElement.classList.toggle("dark", nextDarkMode);
    localStorage.setItem("netbrief-theme", nextDarkMode ? "dark" : "light");
  };

  const estimatedAdWaste = monthlyAdSpend * 0.12;
  const estimatedFeeLeakage = monthlyRevenue * 0.015;
  const estimatedProfitLeakage = estimatedAdWaste + estimatedFeeLeakage;

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-800 dark:bg-[#121418] dark:text-slate-200">
      <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#161920]/90">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6"
        >
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white"
            aria-label="NetBrief home"
          >
            NetBrief
          </Link>
          <div className="flex items-center gap-3">
            <a
              href="#pricing"
              className="hidden rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white sm:inline-block"
            >
              Pricing
            </a>
            <a
              href="https://wa.me"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden rounded-full px-3 py-2 text-sm font-medium text-[#1E3A8A] transition-colors hover:text-[#172554] dark:text-blue-400 dark:hover:text-blue-300 sm:inline-block"
            >
              WhatsApp
            </a>
            <HomeHeaderActions />
          </div>
        </nav>
      </header>

      <main>
        <section className="relative mx-auto flex min-h-[590px] max-w-5xl flex-col items-center justify-center overflow-hidden px-6 pt-20 pb-24 text-center sm:min-h-[620px]">
          <div className="pointer-events-none absolute left-1/2 top-1/2 -z-0 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-900/[0.06] blur-3xl dark:bg-blue-500/[0.08]" />
          <div className="relative z-10">
            <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3.5 py-1.5 text-xs font-medium tracking-wide text-slate-600 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
              Your True Profit
            </div>
            <h1 className="mx-auto max-w-4xl text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-6xl md:text-7xl">
              <span className="mb-2 block whitespace-nowrap text-xl font-semibold text-slate-900 dark:text-white sm:text-2xl md:text-3xl">
                Get Your Store a Co-Founder.
              </span>
              <span className="mt-2 block text-[#1E3A8A] dark:text-blue-400">
                Your One-Desk Operator.
              </span>
            </h1>
            <p className="mx-auto mt-7 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-400 sm:text-lg sm:leading-8">
              See what you really earn after ads, fees, and refunds. Get clear,
              practical next steps to grow your store with confidence.
            </p>
            <div className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
              <Link
                href="/onboarding"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1E3A8A] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#172554] dark:bg-blue-600 dark:hover:bg-blue-500 sm:w-auto"
              >
                Connect Your Store
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Link
                href="/demo"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white/70 px-6 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-900 dark:border-white/[0.12] dark:bg-[#1A1D24] dark:text-slate-200 dark:hover:border-white/25 dark:hover:text-white sm:w-auto"
              >
                Try 1-Click Live Demo
                <ArrowDown aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
            <p className="mt-6 text-xs text-slate-500 dark:text-slate-500">
              Start Read-Only · Optional 1-Click Ad Guard. Your store stays in
              your control.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="how-it-works-steps-heading"
          className="mx-auto max-w-6xl px-6 pb-12 sm:pb-16"
        >
          <h2
            id="how-it-works-steps-heading"
            className="mb-5 text-center text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-500"
          >
            How It Works
          </h2>
          <ol className="grid gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-white/[0.08] dark:bg-[#1A1D24] sm:grid-cols-3 sm:gap-0 sm:p-5">
            {[
              "Connect Store in 60s",
              "Add Product Costs",
              "Get Daily AI Profit Alerts",
            ].map((step, index) => (
              <li
                key={step}
                className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-200 sm:justify-center sm:px-3"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-blue-900/15 bg-blue-950/5 text-xs font-semibold text-[#1E3A8A] dark:border-blue-400/20 dark:bg-blue-500/10 dark:text-blue-300">
                  {index + 1}
                </span>
                <span>{step}</span>
                {index < 2 && (
                  <ArrowRight
                    aria-hidden="true"
                    className="ml-auto h-4 w-4 text-slate-400 dark:text-slate-600 sm:hidden"
                  />
                )}
                {index < 2 && (
                  <ArrowRight
                    aria-hidden="true"
                    className="hidden h-4 w-4 text-slate-400 dark:text-slate-600 sm:block"
                  />
                )}
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-label="Security and privacy"
          className="border-y border-slate-200 bg-white/60 dark:border-white/[0.08] dark:bg-[#161920]/70"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-4 px-6 py-5 sm:grid-cols-4 sm:py-6">
            {trustItems.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center justify-center gap-2.5 text-center text-xs font-medium leading-5 text-slate-600 dark:text-slate-400 sm:text-sm"
              >
                <Icon
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-[#1E3A8A]/80 dark:text-blue-400/80"
                  strokeWidth={1.8}
                />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        <DashboardPreview currency={currency} />

        <section
          id="how-it-works"
          aria-labelledby="pillars-heading"
          className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-24 sm:pb-28"
        >
          <div className="mb-10 flex flex-col gap-3 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-500">
                Built for the work behind every sale
              </p>
              <h2
                id="pillars-heading"
                className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl"
              >
                Clarity for your next move.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-slate-600 dark:text-slate-400">
              A practical partner for store owners who want to make better
              decisions and move with confidence.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {pillars.map(({ icon: Icon, title, description, number }) => (
              <article
                key={title}
                className="group rounded-2xl border border-slate-200/90 bg-white p-6 transition-all hover:border-slate-300 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:hover:border-white/20 sm:p-7"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-200">
                    <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.7} />
                  </div>
                  <span className="text-xs font-medium tracking-widest text-slate-400 dark:text-slate-600">
                    {number}
                  </span>
                </div>
                <h3 className="mt-8 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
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
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1E3A8A] dark:text-blue-400">
              Morning Profit Digest
            </p>
            <h2
              id="morning-digest-heading"
              className="mt-3 max-w-xl text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl"
            >
              Wake Up to Your True Numbers at 8:00 AM
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-400">
              Start every day with the store signals that matter, delivered
              straight to WhatsApp or Email.
            </p>
            <ul className="mt-8 space-y-5">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
                  <CircleDollarSign aria-hidden="true" className="h-4 w-4" />
                </span>
                <span className="text-sm leading-6 text-slate-700 dark:text-slate-300">
                  See daily net profit after ad spend, fees, and refunds.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-300">
                  <BellRing aria-hidden="true" className="h-4 w-4" />
                </span>
                <span className="text-sm leading-6 text-slate-700 dark:text-slate-300">
                  Catch ad-waste alerts before another day of spend slips away.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/20 bg-sky-500/10 text-sky-300">
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </span>
                <span className="text-sm leading-6 text-slate-700 dark:text-slate-300">
                  Spot top-performing SKUs and know what to scale next.
                </span>
              </li>
            </ul>
            <div className="mt-7 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300">
                <MessageCircle aria-hidden="true" className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
                WhatsApp
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300">
                <Mail aria-hidden="true" className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
                Email
              </span>
            </div>
          </div>

          <div className="mx-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-3 shadow-[0_28px_90px_-40px_rgba(30,58,138,0.2)] dark:border-white/[0.08] dark:bg-[#1A1D24] sm:p-4">
            <div className="flex items-center gap-3 border-b border-slate-200 px-2 pb-4 dark:border-white/[0.08]">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-950/5 text-[#1E3A8A] dark:bg-blue-500/10 dark:text-blue-400">
                <MessageCircle aria-hidden="true" className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">NetBrief</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-500">Daily store update</p>
              </div>
              <span className="ml-auto rounded-full border border-blue-900/15 bg-blue-950/5 px-2.5 py-1 text-[10px] font-medium text-[#1E3A8A] dark:border-blue-400/20 dark:bg-blue-500/10 dark:text-blue-300">
                WhatsApp
              </span>
            </div>
            <div className="px-1 pt-4 sm:px-2">
              <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.08] dark:bg-[#161920] sm:p-5">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  8:00 AM <span className="text-slate-500">•</span>{" "}
                  NetBrief Daily Digest
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Yesterday at a glance</p>
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between gap-4 text-sm">
                    <span className="text-slate-600 dark:text-slate-400">Yesterday&apos;s Revenue</span>
                    <span className="font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {formatLandingCurrency(31800, currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 text-sm">
                    <span className="text-slate-600 dark:text-slate-400">Ad Spend</span>
                    <span className="font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {formatLandingCurrency(4720, currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-3 text-sm dark:border-white/[0.08]">
                    <span className="font-medium text-slate-800 dark:text-slate-200">True Net Profit</span>
                    <span className="font-semibold tabular-nums text-[#1E3A8A] dark:text-blue-300">
                      {formatLandingCurrency(18450, currency)}
                    </span>
                  </div>
                </div>
                <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/[0.07] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    1 urgent SKU alert
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-slate-700 dark:text-slate-300">
                    SKU #04 ad spend is up 35% with 0 conversions.
                  </p>
                </div>
                <Link
                  href="/demo"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] transition-colors hover:text-[#172554] dark:text-blue-300 dark:hover:text-blue-200"
                >
                  View Full Breakdown in Dashboard
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="seller-results-heading"
          className="mx-auto max-w-6xl px-6 pb-20 sm:pb-24"
        >
          <div className="mb-8 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1E3A8A] dark:text-blue-400">
              Early beta snapshot
            </p>
            <h2
              id="seller-results-heading"
              className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl"
            >
              Seller results, with trust built in.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
              Illustrative early-beta outcomes, not a guarantee. Actual results
              vary by store, catalog, and ad strategy.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-white/[0.08] dark:bg-[#1A1D24]">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Example ROAS lift scenario
              </p>
              <p className="mt-3 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                +18%
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-400">
                Across participating beta storefronts after reviewing daily
                ad-leak recommendations.
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-white/[0.08] dark:bg-[#1A1D24]">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Wasted ad spend flagged
              </p>
              <p className="mt-3 text-3xl font-bold text-[#1E3A8A] dark:text-blue-300">
                {formatLandingCurrency(420, currency)}
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-400">
                Example monthly opportunity identified from zero-order search
                terms.
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-white/[0.08] dark:bg-[#1A1D24]">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Stockouts prevented in scenario
              </p>
              <p className="mt-3 text-3xl font-bold text-amber-600 dark:text-amber-300">
                3 SKUs
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-400">
                Amazon SP-API compliant · encrypted tokens · read-only by
                default.
              </p>
            </article>
          </div>
        </section>

        <section
          aria-labelledby="profit-leak-heading"
          className="mx-auto max-w-6xl px-6 pb-20 sm:pb-24"
        >
          <div className="grid gap-8 rounded-3xl border border-slate-200/90 bg-white p-6 dark:border-white/[0.08] dark:bg-[#1A1D24] sm:p-9 lg:grid-cols-[1fr_0.8fr] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1E3A8A] dark:text-blue-400">
                Profit leak estimator
              </p>
              <h2
                id="profit-leak-heading"
                className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl"
              >
                How much profit could be slipping away?
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                Adjust your monthly numbers for a directional estimate of ad
                waste and unrecovered fee leakage. This is an estimate, not a
                forecast.
              </p>
              <div className="mt-7 space-y-6">
                <label className="block">
                  <span className="flex items-center justify-between gap-4 text-sm font-medium text-slate-700 dark:text-slate-200">
                    Monthly Revenue
                    <span className="tabular-nums text-[#1E3A8A] dark:text-blue-300">
                      {formatLandingCurrency(monthlyRevenue, currency)}
                    </span>
                  </span>
                  <input
                    type="range"
                    min="1000"
                    max="500000"
                    step="1000"
                    value={monthlyRevenue}
                    onChange={(event) =>
                      setMonthlyRevenue(Number(event.target.value))
                    }
                    className="mt-3 w-full accent-[#1E3A8A] dark:accent-blue-400"
                    aria-label="Monthly revenue"
                  />
                </label>
                <label className="block">
                  <span className="flex items-center justify-between gap-4 text-sm font-medium text-slate-700 dark:text-slate-200">
                    Monthly Ad Spend
                    <span className="tabular-nums text-[#1E3A8A] dark:text-blue-300">
                      {formatLandingCurrency(monthlyAdSpend, currency)}
                    </span>
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="100000"
                    step="500"
                    value={monthlyAdSpend}
                    onChange={(event) =>
                      setMonthlyAdSpend(Number(event.target.value))
                    }
                    className="mt-3 w-full accent-[#1E3A8A] dark:accent-blue-400"
                    aria-label="Monthly ad spend"
                  />
                </label>
              </div>
            </div>
            <div className="rounded-2xl border border-blue-900/10 bg-blue-950/[0.03] p-5 dark:border-blue-300/10 dark:bg-blue-500/[0.04] sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Estimated monthly leakage
              </p>
              <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatLandingCurrency(estimatedProfitLeakage, currency)}
              </p>
              <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 text-sm dark:border-white/[0.08]">
                <p className="flex justify-between gap-4 text-slate-600 dark:text-slate-400">
                  <span>Potential ad waste (12%)</span>
                  <span className="font-medium tabular-nums text-slate-900 dark:text-slate-200">
                    {formatLandingCurrency(estimatedAdWaste, currency)}
                  </span>
                </p>
                <p className="flex justify-between gap-4 text-slate-600 dark:text-slate-400">
                  <span>Unrecovered fees (1.5%)</span>
                  <span className="font-medium tabular-nums text-slate-900 dark:text-slate-200">
                    {formatLandingCurrency(estimatedFeeLeakage, currency)}
                  </span>
                </p>
              </div>
              <Link
                href="/onboarding"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1E3A8A] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#172554] dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Start Free 30-Day Trial
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        <PricingSection currency={currency} onCurrencyChange={setCurrency} />
      </main>

      <footer className="border-t border-slate-200 dark:border-white/[0.08]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-7 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between dark:text-slate-500">
          <span>© 2026 NetBrief. All rights reserved.</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link
              href="/calculator"
              className="text-[#1E3A8A] hover:underline dark:text-blue-400"
            >
              Free True Profit Margin Calculator
            </Link>
            <Link href="/privacy" className="hover:text-slate-900 hover:underline dark:hover:text-slate-300">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-slate-900 hover:underline dark:hover:text-slate-300">
              Terms of Service
            </Link>
            <Link href="/contact" className="hover:text-slate-900 hover:underline dark:hover:text-slate-300">
              Contact / Support
            </Link>
            <a
              href="https://wa.me"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1E3A8A] hover:underline dark:text-blue-400"
            >
              Chat on WhatsApp
            </a>
            <span>Built for founders who are ready to grow.</span>
          </div>
        </div>
      </footer>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
        aria-pressed={isDarkMode}
        className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/85 px-3.5 py-2 text-xs font-medium text-slate-600 shadow-sm backdrop-blur-md opacity-85 transition hover:opacity-100 hover:border-slate-300 hover:text-slate-900 dark:border-white/[0.08] dark:bg-[#1A1D24]/85 dark:text-slate-400 dark:hover:text-white"
      >
        {isDarkMode ? (
          <>
            <Sun className="h-3.5 w-3.5" />
            <span>Light</span>
          </>
        ) : (
          <>
            <Moon className="h-3.5 w-3.5" />
            <span>Dark</span>
          </>
        )}
      </button>
    </div>
  );
}
                  