"use client";

import { useState } from "react";
import { Check, ShieldCheck, Sparkles, X } from "lucide-react";

const PLANS = [
  {
    name: "Starter",
    trialText: "Always Free",
    price: "₹0",
    period: "/month",
    billingNote: "No payment method required",
    description: "For testing your store & basic AI insights",
    features: [
      "1 Connected Store (Shopify, WooCommerce, Amazon)",
      "15 Margin.os assistant messages / month",
      "Basic store overview",
    ],
    cta: "Current Plan",
    isPaid: false,
    highlighted: false,
  },
  {
    name: "Growth",
    trialText: "1st Month ₹0 Free Trial",
    price: "₹999",
    period: "/month after trial",
    billingNote: "₹0 for 30 days • Reminder sent before billing starts",
    description: "Unlimited Margin.os assistant & voice support",
    features: [
      "First 30 days completely free (₹0 today)",
      "Up to 3 Connected Stores",
      "Unlimited Margin.os Assistant Chat & Voice",
      "WhatsApp Store Alerts & Daily Brief Sync",
    ],
    cta: "Activate 1-Month Free Trial",
    isPaid: true,
    highlighted: true,
  },
  {
    name: "Scale",
    trialText: "1st Month ₹0 Free Trial",
    price: "₹2,499",
    period: "/month after trial",
    billingNote: "₹0 for 30 days • Reminder sent before billing starts",
    description: "Full automation & priority AI strategy",
    features: [
      "First 30 days completely free (₹0 today)",
      "Unlimited Stores & Team Members",
      "Automated Marketing & Profit Audits",
      "Priority WhatsApp Margin.os Assistant Hotline",
    ],
    cta: "Activate 1-Month Free Trial",
    isPaid: true,
    highlighted: false,
  },
];

export default function SubscriptionPlans({
  isOpen,
  onClose,
  onSelectPlan,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelectPlan?: (planName: string) => void;
}) {
  const [activatedPlan, setActivatedPlan] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleStartTrial = (plan: (typeof PLANS)[number]) => {
    if (!plan.isPaid) return;
    setActivatedPlan(plan.name);
    onSelectPlan?.(plan.name);
    const whatsappMsg = encodeURIComponent(
      `Hi Margin.os! I just activated my 30-day free trial for the ${plan.name} plan (${plan.price}/mo after 30 days).`
    );
    window.open(
      `https://wa.me/?text=${whatsappMsg}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-white shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-2 text-zinc-400 hover:bg-zinc-900 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6 text-center">
          <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" /> First Month Free on Paid Plans
          </div>
          <h2 className="text-2xl font-bold">Start Your 30-Day Free Trial</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Enjoy 30 days free with ₹0 due today. You will get a reminder before Day 30 to cancel anytime or continue your subscription.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-xl border p-5 ${
                plan.highlighted
                  ? "border-emerald-500 bg-zinc-900/90"
                  : "border-zinc-800 bg-zinc-900/40"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold">{plan.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      plan.highlighted
                        ? "bg-emerald-500/20 text-emerald-400"
                        : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {plan.trialText}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-bold">{plan.price}</span>
                  <span className="text-xs text-zinc-400">{plan.period}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-emerald-400/90">
                  {plan.billingNote}
                </p>
                <p className="mt-2 text-xs text-zinc-400">{plan.description}</p>

                <ul className="mt-4 space-y-2.5 text-sm text-zinc-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => handleStartTrial(plan)}
                disabled={!plan.isPaid}
                className={`mt-6 w-full rounded-lg py-2.5 text-sm font-medium transition ${
                  plan.highlighted
                    ? "bg-emerald-500 text-black hover:bg-emerald-400"
                    : plan.isPaid
                    ? "border border-zinc-700 bg-zinc-800 text-white hover:bg-zinc-700"
                    : "cursor-default border border-zinc-800 bg-zinc-900 text-zinc-500"
                }`}
              >
                {activatedPlan === plan.name ? "Trial Activated!" : plan.cta}
              </button>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-4 py-2.5 text-xs text-zinc-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            No upfront charge today. You receive a reminder before Day 30 so you can cancel anytime in 1 click.
          </span>
        </div>
      </div>
    </div>
  );
}