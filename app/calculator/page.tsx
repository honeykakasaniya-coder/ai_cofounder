"use client";

import Link from "next/link";
import { useState } from "react";
import BrandLogo from "@/components/BrandLogo";

const costFields = [
  { key: "productCosts", label: "Product costs (COGS)" },
  { key: "adSpend", label: "Advertising spend" },
  { key: "fees", label: "Store & marketplace fees" },
  { key: "refunds", label: "Refunds and returns" },
] as const;

type CostKey = (typeof costFields)[number]["key"];
type Currency = "USD" | "INR";
type Amounts = Record<CostKey | "revenue", string>;

const initialAmounts: Amounts = {
  revenue: "",
  productCosts: "",
  adSpend: "",
  fees: "",
  refunds: "",
};

function getAmount(value: string) {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.max(amount, 0) : 0;
}

export default function ProfitMarginCalculatorPage() {
  const [currency, setCurrency] = useState<Currency>("USD");
  const [amounts, setAmounts] = useState<Amounts>(initialAmounts);

  const revenue = getAmount(amounts.revenue);
  const totalCosts = costFields.reduce(
    (total, field) => total + getAmount(amounts[field.key]),
    0,
  );
  const trueProfit = revenue - totalCosts;
  const trueMargin = revenue > 0 ? (trueProfit / revenue) * 100 : null;
  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);

  const updateAmount = (key: keyof Amounts, value: string) => {
    setAmounts((current) => ({ ...current, [key]: value }));
  };

  return (
    <main className="min-h-screen bg-[#09090B] px-6 py-12 text-zinc-300 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="inline-flex text-zinc-400 transition-colors hover:text-white">
          <BrandLogo className="text-sm" />
        </Link>

        <header className="mt-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
            Free calculator
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            True Profit Margin Calculator
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">
            See what your store keeps after product costs, advertising, fees,
            and refunds. Enter your numbers to calculate your true profit and
            margin.
          </p>
        </header>

        <section
          aria-label="Profit margin calculator"
          className="mt-8 grid gap-6 rounded-2xl border border-zinc-800 bg-[#111113] p-5 sm:p-7 md:grid-cols-[1fr_0.85fr]"
        >
          <div className="space-y-5">
            <div className="flex items-end justify-between gap-4">
              <label
                htmlFor="currency"
                className="text-sm font-medium text-zinc-200"
              >
                Currency
              </label>
              <select
                id="currency"
                value={currency}
                onChange={(event) =>
                  setCurrency(event.target.value === "INR" ? "INR" : "USD")
                }
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus-visible:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400/30"
              >
                <option value="USD">USD ($)</option>
                <option value="INR">INR (₹)</option>
              </select>
            </div>
            <div className="space-y-2">
              <label
                htmlFor="revenue"
                className="block text-sm font-medium text-zinc-200"
              >
                Gross sales revenue
              </label>
              <input
                id="revenue"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={amounts.revenue}
                onChange={(event) =>
                  updateAmount("revenue", event.target.value)
                }
                placeholder="0.00"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-sm text-white outline-none placeholder:text-zinc-600 focus-visible:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400/30"
              />
            </div>
            {costFields.map(({ key, label }) => (
              <div key={key} className="space-y-2">
                <label
                  htmlFor={key}
                  className="block text-sm font-medium text-zinc-200"
                >
                  {label}
                </label>
                <input
                  id={key}
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={amounts[key]}
                  onChange={(event) => updateAmount(key, event.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-sm text-white outline-none placeholder:text-zinc-600 focus-visible:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400/30"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-col justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-5 sm:p-6">
            <p className="text-sm font-medium text-zinc-300">True net profit</p>
            <p className="mt-2 break-words text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {formatCurrency(trueProfit)}
            </p>
            <div className="my-5 border-t border-zinc-800" />
            <p className="text-sm font-medium text-zinc-300">
              True profit margin
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-emerald-300">
              {trueMargin === null ? "—" : `${trueMargin.toFixed(2)}%`}
            </p>
            <p className="mt-4 text-xs leading-5 text-zinc-500">
              True profit = sales − product costs − ad spend − fees − refunds.
              Enter gross sales to see your margin.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
