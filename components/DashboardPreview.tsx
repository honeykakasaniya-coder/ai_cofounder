import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CircleDollarSign,
  RotateCcw,
  Wallet,
} from "lucide-react";
import DemoDashboardFeatures from "@/components/DemoDashboardFeatures";
import LandingCurrencyAmount from "@/components/LandingCurrencyAmount";
import { mockDemoFeatures } from "@/lib/mockStoreData";

const metrics = [
  {
    label: "Net Profit",
    value: <LandingCurrencyAmount kind="netProfit" />,
    change: "+12.8%",
    icon: CircleDollarSign,
    positive: true,
  },
  {
    label: "Ad Spend ROAS",
    value: "3.8x",
    change: "+0.4x",
    icon: BarChart3,
    positive: true,
  },
  {
    label: "Refund Rate",
    value: "2.1%",
    change: "-0.6%",
    icon: RotateCcw,
    positive: true,
  },
  {
    label: "Net Margin",
    value: "24.5%",
    change: "+2.3%",
    icon: Wallet,
    positive: true,
  },
];

export default function DashboardPreview() {
  return (
    <section
      aria-label="CoFounder.ai dashboard preview"
      className="mx-auto max-w-5xl px-6 pb-24 sm:pb-28"
    >
      <div className="overflow-hidden rounded-3xl border border-zinc-800 bg-[#101012] shadow-[0_32px_100px_-40px_rgba(16,185,129,0.28)]">
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
              <BarChart3 aria-hidden="true" className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Store overview</p>
              <p className="mt-0.5 text-xs text-zinc-500">Today · All channels</p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Demo store · Sample data
          </div>
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:gap-4 sm:p-7 lg:grid-cols-4">
          {metrics.map(({ label, value, change, icon: Icon, positive }) => (
            <article
              key={label}
              className="rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-zinc-400">{label}</p>
                <Icon
                  aria-hidden="true"
                  className="h-4 w-4 text-zinc-500"
                  strokeWidth={1.8}
                />
              </div>
              <p className="mt-4 text-2xl font-semibold tracking-tight text-white">
                {value}
              </p>
              <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                {positive ? (
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight aria-hidden="true" className="h-3.5 w-3.5" />
                )}
                {change}
                <span className="font-normal text-zinc-500">vs. last week</span>
              </p>
            </article>
          ))}
        </div>

        <div className="px-4 pb-4 sm:px-7 sm:pb-7">
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-4 sm:flex sm:items-center sm:gap-4 sm:p-5">
            <div className="mb-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10 text-lg sm:mb-0">
              <span aria-hidden="true">⚠️</span>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
                AI action · Protect your profit
              </p>
              <p className="mt-1.5 text-sm leading-6 text-zinc-200">
                Alert: SKU #04 ad spend rose 35% today with 0 conversions. Pause
                campaign to save{" "}
                <LandingCurrencyAmount kind="alertSavings" />.
              </p>
            </div>
            <Link
              href="/demo?tab=suggestions"
              className="mt-3 inline-flex shrink-0 rounded-full border border-amber-400/25 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-400/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:ml-auto sm:mt-0"
            >
              Review action
            </Link>
          </div>
        </div>
      </div>
      <div className="mt-6">
        <DemoDashboardFeatures features={mockDemoFeatures} />
      </div>
    </section>
  );
}
