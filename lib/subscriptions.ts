export const SUBSCRIPTION_PLANS = ["starter", "growth", "scale"] as const;

export type SubscriptionPlan = (typeof SUBSCRIPTION_PLANS)[number];

export function readSubscriptionPlanFromUrl(): SubscriptionPlan | null {
  const plan = new URLSearchParams(window.location.search).get("plan");
  return SUBSCRIPTION_PLANS.find((validPlan) => validPlan === plan) ?? null;
}
