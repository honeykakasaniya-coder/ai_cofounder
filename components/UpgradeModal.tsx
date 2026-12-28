"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatLandingCurrency, type Currency } from "@/lib/currency";
import {
  SUBSCRIPTION_PLAN_PRICES,
  type SubscriptionPlan,
} from "@/lib/subscriptions";

export type BillingCurrency = Currency;

const PLAN_DETAILS = {
  growth: {
    name: "Growth",
  },
  scale: {
    name: "Scale",
  },
} as const;

export default function UpgradeModal({
  plan,
  currency,
  onClose,
}: {
  plan: SubscriptionPlan | null;
  currency: BillingCurrency;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!plan || plan === "starter") return null;

  const details = PLAN_DETAILS[plan];
  const billingMode = process.env.NEXT_PUBLIC_BILLING_MODE;

  async function startCheckout() {
    setIsSubmitting(true);
    setError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
        error: authError,
      } = await supabase.auth.getSession();
      if (authError) throw authError;

      if (!session) {
        router.push(
          `/onboarding?plan=${plan}&currency=${currency}`,
        );
        return;
      }

      const isTrialBypass = billingMode === "trial_bypass";
      const response = await fetch(
        isTrialBypass
          ? "/api/subscription/select"
          : "/api/subscription/checkout",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            isTrialBypass ? { plan } : { plan, currency },
          ),
        },
      );
      const result = (await response.json()) as {
        error?: string;
        checkoutUrl?: string;
      };
      if (!response.ok) {
        throw new Error(result.error || "Could not start checkout.");
      }

      if (isTrialBypass) {
        router.push("/dashboard");
        router.refresh();
      } else if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
      } else {
        throw new Error("The payment provider did not return a checkout URL.");
      }
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not start checkout.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-modal-title"
        className="relative w-full max-w-md rounded-2xl border border-zinc-700 bg-[#111113] p-6 text-zinc-200 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close checkout"
          className="absolute right-4 top-4 rounded-lg p-2 text-zinc-400 hover:bg-zinc-900 hover:text-white"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>

        <p className="text-xs font-medium uppercase tracking-wide text-emerald-400">
          30-day free trial
        </p>
        <h2
          id="upgrade-modal-title"
          className="mt-2 text-2xl font-semibold text-white"
        >
          Start your {details.name} plan
        </h2>
        <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-medium text-white">{details.name}</span>
            <span className="text-lg font-semibold text-white">
              {formatLandingCurrency(
                SUBSCRIPTION_PLAN_PRICES[plan][currency],
                currency,
                currency,
              )}
              <span className="ml-1 text-xs font-normal text-zinc-400">
                / month after trial
              </span>
            </span>
          </div>
          <div className="mt-4 flex items-center gap-2 border-t border-zinc-800 pt-4 text-sm">
            <Check
              aria-hidden="true"
              className="h-4 w-4 text-emerald-400"
            />
            <span className="text-zinc-300">
              30-Day Free Trial — {currency === "INR" ? "₹0" : "$0"} due today
            </span>
          </div>
        </div>

        {billingMode === "trial_bypass" && (
          <span className="mt-4 inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300">
            Payment Gateway Connecting Soon
          </span>
        )}

        {error && (
          <p role="alert" className="mt-4 text-sm text-rose-300">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={() => void startCheckout()}
          disabled={isSubmitting || !["trial_bypass", "live"].includes(billingMode || "")}
          className="mt-5 w-full rounded-xl bg-emerald-400 px-4 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-300 disabled:cursor-wait disabled:opacity-60"
        >
          {isSubmitting
            ? "Please wait..."
            : billingMode === "trial_bypass"
              ? "Start 30-Day Free Trial Now"
              : billingMode === "live"
                ? "Continue to secure checkout"
                : "Billing is not configured"}
        </button>
        <p className="mt-3 text-center text-xs text-zinc-500">
          Cancel anytime. No charge during your 30-day free trial.
        </p>
      </section>
    </div>
  );
}
