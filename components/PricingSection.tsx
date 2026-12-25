"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleDollarSign, ShieldCheck, Sparkles } from "lucide-react";
import { PlanActionButton } from "@/components/HomeActions";
import UpgradeModal from "@/components/UpgradeModal";
import {
  getBrowserDefaultCurrency,
  setLandingCurrency,
  type Currency,
} from "@/lib/currency";
import type { SubscriptionPlan } from "@/lib/subscriptions";

const planIds: Record<string, SubscriptionPlan> = {
  Starter: "starter",
  Growth: "growth",
  Scale: "scale",
};

const plans = [
  {
    name: "Starter",
    prices: { INR: "₹0", USD: "$0" },
    features: [
      "1 Connected Store",
      "Basic Daily Sales Overview",
      "15 NetBrief assistant messages/month",
    ],
    highlighted: false,
  },
  {
    name: "Growth",
    prices: { INR: "₹1,499", USD: "$19" },
    features: [
      "Up to 3 Stores",
      "6-in-1 Amazon Profit & Risk Diagnostics",
      "1-Click Negative Keyword & Ad Leak Shield",
      "Automated 8:00 AM Email, Slack & WhatsApp Digest",
      "Competitor Price & Buy Box Radar",
      "Low-Stock Velocity Alerts",
      "Unlimited AI Chat & Voice",
    ],
    highlighted: true,
  },
  {
    name: "Scale",
    prices: { INR: "₹3,999", USD: "$49" },
    features: [
      "Unlimited Stores",
      "6-in-1 Profit & Risk Diagnostics",
      "Competitor Price & Buy Box Radar",
      "Automated 8:00 AM Email & Slack/WhatsApp Digest",
      "Unlimited Team Members",
      "1-Click Negative Keyword & Ad Leak Shield",
      "1-Click AI Action Execution",
      "Automated Weekly P&L & Tax & GST Reports",
    ],
    highlighted: true,
  },
];

export default function PricingSection() {
  const [currency, setCurrency] = useState<Currency>("INR");
  const hasManuallySelectedCurrency = useRef(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(
    null,
  );

  useEffect(() => {
    const defaultCurrency = getBrowserDefaultCurrency();
    if (!hasManuallySelectedCurrency.current) {
      setCurrency(defaultCurrency);
      setLandingCurrency(defaultCurrency);
    }

    const params = new URLSearchParams(window.location.search);
    const plan = params.get("checkout_plan");
    if (plan === "growth" || plan === "scale") {
      const currencyParam = params.get("currency");
      const requestedCurrency =
        currencyParam === "INR" || currencyParam === "USD"
          ? currencyParam
          : defaultCurrency;
      const timer = window.setTimeout(() => {
        setSelectedPlan(plan);
        setCurrency(requestedCurrency);
        setLandingCurrency(requestedCurrency);
      }, 0);
      window.history.replaceState(null, "", "/#pricing");
      return () => window.clearTimeout(timer);
    }
  }, []);

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-24 sm:pb-32"
    >
      <div className="mb-12 text-center">
        <div className="mx-auto mb-6 inline-flex rounded-full border border-zinc-800 bg-zinc-900/80 p-1">
          {(["INR", "USD"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={currency === option}
              onClick={() => {
                hasManuallySelectedCurrency.current = true;
                setCurrency(option);
                setLandingCurrency(option);
              }}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                currency === option
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {option === "INR" ? "INR ₹" : "USD $"}
            </button>
          ))}
        </div>
        <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
          <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
          30-day free trial on paid plans
        </div>
        <h2
          id="pricing-heading"
          className="text-2xl font-bold tracking-tight text-white sm:text-4xl"
        >
          The right plan to grow profitably.
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
          Start free, then upgrade when you&apos;re ready. Paid plans include a
          30-day free trial.
        </p>
      </div>

      <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-500/25 bg-gradient-to-r from-emerald-500/[0.12] via-zinc-900/80 to-zinc-900/60 px-5 py-4 shadow-[0_12px_40px_-28px_rgba(16,185,129,0.5)] sm:px-6">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
          <CircleDollarSign aria-hidden="true" className="h-5 w-5" />
        </span>
        <p className="text-sm font-medium leading-6 text-zinc-200 sm:text-base">
          One prevented stockout or paused bleeder ad pays for an entire year of{" "}
          <span className="font-semibold text-emerald-300">NetBrief.</span>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <article
            key={plan.name}
            className={`flex flex-col justify-between rounded-2xl border p-6 sm:p-7 ${
              plan.highlighted
                ? "border-emerald-500/80 bg-zinc-900/80 shadow-[0_16px_64px_-32px_rgba(16,185,129,0.35)]"
                : "border-zinc-800 bg-[#111113]"
            }`}
          >
            <div>
              <div className="flex min-h-7 items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                <div className="flex items-center gap-1.5">
                  {plan.name !== "Starter" && (
                    <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-300">
                      30-day free trial
                    </span>
                  )}
                  {plan.highlighted && (
                    <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
                      {plan.name === "Growth" ? "Most Popular" : "Full toolkit"}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-white">
                  {plan.prices[currency]}
                </span>
                <span className="text-xs text-zinc-400">/mo</span>
              </div>
              {plan.name !== "Starter" && (
                <p className="mt-1.5 text-xs text-emerald-400">
                  30 days free, then {plan.prices[currency]}/month
                </p>
              )}
              {plan.name === "Scale" && (
                <p className="mt-1 text-[11px] text-zinc-500">
                  USD $49/mo · INR ₹3,999/mo
                </p>
              )}
              <ul className="mt-6 space-y-3 text-sm text-zinc-300">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
            <PlanActionButton
              plan={planIds[plan.name]}
              label={plan.name === "Starter" ? "Get started free" : "Start 30-day free trial"}
              highlighted={plan.highlighted}
              currency={currency}
            />
          </article>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-4 py-3 text-center text-xs text-zinc-400">
        <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-400" />
        <span>Cancel anytime. No charge during your 30-day free trial.</span>
      </div>
      <UpgradeModal
        plan={selectedPlan}
        currency={currency}
        onClose={() => setSelectedPlan(null)}
      />
    </section>
  );
}
