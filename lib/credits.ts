import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type CreditBalance = {
  aiMessagesUsed: number;
  aiMessagesLimit: number;
  bonusCredits: number;
};

export type CreditConfirmationRequest = {
  cost: number;
  actionName: string;
  remainingCredits: number;
};

export type CreditConfirmationDecision = {
  confirmed: boolean;
  alwaysAllow: boolean;
};

export type CreditConsumptionResult =
  | { consumed: true; balance: CreditBalance }
  | {
      consumed: false;
      reason: "insufficient";
      actionName: string;
      balance: CreditBalance;
      remainingCredits: number;
    }
  | {
      consumed: false;
      reason: "cancelled";
      balance: CreditBalance;
      remainingCredits: number;
    };

export async function consumeCredits(
  cost: number,
  actionName: string,
  requestConfirmation: (
    request: CreditConfirmationRequest,
  ) => Promise<CreditConfirmationDecision>,
): Promise<CreditConsumptionResult> {
  if (!Number.isInteger(cost) || cost < 1 || cost > 3) {
    throw new Error("Credit cost must be between 1 and 3.");
  }

  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Please sign in again to continue.");

  let confirmationHandled = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabase
      .from("user_subscriptions")
      .select("ai_messages_used, ai_messages_limit, bonus_credits")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Your subscription could not be loaded.");

    const current = data;
    const used = Math.max(0, current.ai_messages_used);
    const limit = current.ai_messages_limit;
    const bonusCredits = Math.max(0, current.bonus_credits ?? 0);

    if (limit < 0) {
      return {
        consumed: true,
        balance: { aiMessagesUsed: used, aiMessagesLimit: limit, bonusCredits },
      };
    }

    const dailyRemaining = Math.max(0, limit - used);
    const bonusNeeded = Math.max(0, cost - dailyRemaining);
    const balance = { aiMessagesUsed: used, aiMessagesLimit: limit, bonusCredits };
    const remainingCredits = dailyRemaining + bonusCredits;
    if (bonusNeeded > bonusCredits) {
      return {
        consumed: false,
        reason: "insufficient",
        actionName,
        balance,
        remainingCredits,
      };
    }

    if (!confirmationHandled) {
      const alwaysAllow =
        typeof window !== "undefined" &&
        window.localStorage.getItem("cofounder_always_allow_credits") === "true";
      if (!alwaysAllow) {
        const decision = await requestConfirmation({
          cost,
          actionName,
          remainingCredits,
        });
        if (!decision.confirmed) {
          return {
            consumed: false,
            reason: "cancelled",
            balance,
            remainingCredits,
          };
        }
        if (decision.alwaysAllow) {
          window.localStorage.setItem("cofounder_always_allow_credits", "true");
        }
      }
      confirmationHandled = true;
    }

    const consumedDaily = Math.min(cost, dailyRemaining);
    let update = supabase
      .from("user_subscriptions")
      .update({
        ai_messages_used: used + consumedDaily,
        bonus_credits: bonusCredits - bonusNeeded,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id)
      .eq("ai_messages_used", current.ai_messages_used)
      .eq("ai_messages_limit", limit);

    update =
      current.bonus_credits === null
        ? update.is("bonus_credits", null)
        : update.eq("bonus_credits", current.bonus_credits);

    const { data: updated, error: updateError } = await update
      .select("ai_messages_used, ai_messages_limit, bonus_credits")
      .maybeSingle();
    if (updateError) throw updateError;
    if (updated) {
      return {
        consumed: true,
        balance: {
          aiMessagesUsed: updated.ai_messages_used,
          aiMessagesLimit: updated.ai_messages_limit,
          bonusCredits: Math.max(0, updated.bonus_credits ?? 0),
        },
      };
    }
  }

  throw new Error(
    "Your credit balance changed in another session. Please try the action again.",
  );
}
