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
import { formatLandingCurrency, type Currency } from "@/lib/currency";

export default function DashboardPreview({ currency }: { currency: Currency }) {
  const metrics = [
    {
      label: "Net Profit",
      value: <LandingCurrencyAmount kind="netProfit" currency={currency} />,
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

  return (
    <section
      aria-label="Margin.os dashboard preview"
      className="mx-auto max-w-5xl px-6 pb-24 sm:pb-28"
    >
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/[0.08] sm:px-7">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-950/5 text-[#1E3A8A] dark:bg-blue-500/10 dark:text-blue-300">
              <BarChart3 aria-hidden="true" className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Store overview</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Today · All channels</p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-[#1E3A8A] dark:bg-blue-400" />
            Storefront: Northstar Home · Live Preview
          </div>
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:gap-4 sm:p-7 lg:grid-cols-4">
          {metrics.map(({ label, value, change, icon: Icon, positive }) => (
            <article
              key={label}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#161920]"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
                <Icon
                  aria-hidden="true"
                  className="h-4 w-4 text-slate-400 dark:text-slate-500"
                  strokeWidth={1.8}
                />
              </div>
              <p className={`mt-4 text-2xl font-semibold tracking-tight ${label === "Net Profit" ? "text-emerald-600 dark:text-emerald-400" : "text-slate-900 dark:text-slate-100"}`}>
                {value}
              </p>
              <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#1E3A8A] dark:text-blue-300">
                {positive ? (
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight aria-hidden="true" className="h-3.5 w-3.5" />
                )}
                {change}
                <span className="font-normal text-slate-400 dark:text-slate-500">vs. last week</span>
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
              <p className="mt-1.5 text-sm leading-6 text-slate-700 dark:text-slate-200">
                Alert: SKU #04 ad spend rose 35% today with 0 conversions. Pause
                campaign to save{" "}
                <LandingCurrencyAmount
                  kind="alertSavings"
                  currency={currency}
                />.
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
        <DemoDashboardFeatures
          features={mockDemoFeatures}
          currency={currency}
          formatMoney={(amount) => formatLandingCurrency(amount, currency)}
        />
      </div>
    </section>
  );
}
