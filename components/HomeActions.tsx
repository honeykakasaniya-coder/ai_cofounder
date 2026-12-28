"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SubscriptionPlan } from "@/lib/subscriptions";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import UpgradeModal, { type BillingCurrency } from "@/components/UpgradeModal";

export function HomeHeaderActions() {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function navigate(destination: "dashboard" | "onboarding") {
    setIsChecking(true);
    setError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;

      if (!user) {
        router.push("/onboarding");
        return;
      }

      const { data: subscription, error: subscriptionError } = await supabase
        .from("user_subscriptions")
        .select("plan")
        .eq("user_id", user.id)
        .maybeSingle();
      if (subscriptionError) throw subscriptionError;

      if (!subscription || subscription.plan === "none") {
        router.push("/#pricing");
        return;
      }

      router.push(destination === "dashboard" ? "/dashboard" : "/onboarding");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "We couldn't check your subscription. Please try again.",
      );
    } finally {
      setIsChecking(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void navigate("dashboard")}
        disabled={isChecking}
        className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 disabled:opacity-60 dark:text-slate-300 dark:hover:text-white"
      >
        Dashboard
      </button>
      <button
        type="button"
        onClick={() => void navigate("onboarding")}
        disabled={isChecking}
        className="rounded-full bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
      >
        Get started
      </button>
      {error && (
        <p role="alert" className="absolute right-6 top-16 text-xs text-red-300">
          {error}
        </p>
      )}
    </>
  );
}

export function PlanActionButton({
  plan,
  label,
  highlighted,
  currency = "INR",
}: {
  plan: SubscriptionPlan;
  label: string;
  highlighted: boolean;
  currency?: BillingCurrency;
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  async function handleSelectPlan() {
    if (plan !== "starter") {
      setIsUpgradeOpen(true);
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;

      if (!user) {
        router.push(`/onboarding?plan=${plan}&currency=${currency}`);
        return;
      }

      const { error: subscriptionError } = await supabase
        .from("user_subscriptions")
        .upsert(
          {
            user_id: user.id,
            plan,
            status: plan === "starter" ? "active" : "trialing",
            trial_ends_at:
              plan === "starter"
                ? null
                : new Date(
                    Date.now() + 30 * 24 * 60 * 60 * 1000,
                  ).toISOString(),
            ai_messages_limit: plan === "starter" ? 15 : -1,
            max_stores: plan === "starter" ? 1 : plan === "growth" ? 3 : 999,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        );
      if (subscriptionError) {
        setError(subscriptionError.message);
        return;
      }

      router.push("/dashboard");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "We couldn't start your plan. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div className="mt-7">
        <button
          type="button"
          onClick={() => void handleSelectPlan()}
          disabled={isSubmitting}
          className={`inline-flex w-full items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
            highlighted
              ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
              : "border border-zinc-700 bg-zinc-900 text-white hover:border-zinc-500"
          }`}
        >
          {isSubmitting ? "Please wait..." : label}
        </button>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-300">
            {error}
          </p>
        )}
      </div>
      <UpgradeModal
        plan={isUpgradeOpen ? plan : null}
        currency={currency}
        onClose={() => setIsUpgradeOpen(false)}
      />
    </>
  );
}
