export const SUBSCRIPTION_PLANS = ["starter", "growth", "scale"] as const;

export type SubscriptionPlan = (typeof SUBSCRIPTION_PLANS)[number];

export function readSubscriptionPlanFromUrl(): SubscriptionPlan | null {
  const plan = new URLSearchParams(window.location.search).get("plan");
  return SUBSCRIPTION_PLANS.find((validPlan) => validPlan === plan) ?? null;
}

export async function selectSubscriptionPlan(
  userId: string,
  plan: SubscriptionPlan,
  accessToken: string | undefined,
) {
  const response = await fetch("/api/subscription/select", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, plan, accessToken }),
  });
  const data: unknown = await response.json();

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : "We couldn't start your plan. Please try again.";
    throw new Error(message);
  }
}
