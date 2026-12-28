export const SUBSCRIPTION_PLANS = ["starter", "growth", "scale"] as const;

export type SubscriptionPlan = (typeof SUBSCRIPTION_PLANS)[number];
export type BillingCurrency = "INR" | "USD";

export const SUBSCRIPTION_PLAN_PRICES: Record<
  SubscriptionPlan,
  Record<BillingCurrency, number>
> = {
  starter: { INR: 0, USD: 0 },
  growth: { INR: 1499, USD: 19 },
  scale: { INR: 3999, USD: 49 },
};

export function readSubscriptionPlanFromUrl(): SubscriptionPlan | null {
  const plan = new URLSearchParams(window.location.search).get("plan");
  return SUBSCRIPTION_PLANS.find((validPlan) => validPlan === plan) ?? null;
}
