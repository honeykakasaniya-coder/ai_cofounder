"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  CircleHelp,
  LayoutDashboard,
  LoaderCircle,
  RefreshCw,
  Settings2,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import {
  createSupabaseBrowserClient,
  type StorePlatform,
} from "@/lib/supabase/client";
import AmazonDiagnosticsPanel from "@/components/AmazonDiagnosticsPanel";
import FloatingCofounderDock from "@/components/FloatingCofounderDock";
import CogsUploadModal from "@/components/CogsUploadModal";
import CogsManager, {
  type CogsFinancials,
} from "@/components/CogsManager";
import DigestAlertsCard from "@/components/DigestAlertsCard";
import CompetitorAlertsCard from "@/components/CompetitorAlertsCard";
import CreditUpgradeModal from "@/components/CreditUpgradeModal";
import CreditConfirmationModal from "@/components/CreditConfirmationModal";
import UpgradeModal from "@/components/UpgradeModal";
import DigestSetupCard from "@/components/DigestSetupCard";
import type { SubscriptionPlan } from "@/lib/subscriptions";
import SalesProfitChart, {
  type DailyMetricPoint,
} from "@/components/SalesProfitChart";
import { mockStoreData } from "@/lib/mockStoreData";
import {
  consumeCredits,
  type CreditConfirmationDecision,
  type CreditConfirmationRequest,
} from "@/lib/credits";

type Store = {
  id: string;
  name: string;
  platform: StorePlatform;
  url: string | null;
};

type Subscription = {
  plan: string;
  status: string;
  trial_ends_at: string | null;
  ai_messages_used: number;
  ai_messages_limit: number;
  bonus_credits: number | null;
  max_stores: number;
};

type StoreIntegration = Record<string, unknown> & {
  store_id?: string | null;
  refresh_token?: string | null;
  sync_mode?: string | null;
  last_synced_at?: string | null;
  is_connected?: boolean | null;
  gross_sales?: number | string | null;
  orders_count?: number | string | null;
  conversion_rate?: number | string | null;
  marketing_roas?: number | string | null;
  daily_metrics?: unknown;
  daily_sales?: unknown;
  sales_data?: unknown;
  daily_data?: unknown;
  net_profit?: number | string | null;
  total_net_profit?: number | string | null;
};

type DateRange = "7D" | "30D" | "90D";

type Suggestion = {
  id: string;
  title: string;
  detail: string;
  impact: string;
};

function isSuggestion(value: unknown): value is Suggestion {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    "detail" in value &&
    typeof value.detail === "string" &&
    "impact" in value &&
    typeof value.impact === "string"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSuggestionArray(value: unknown): value is Suggestion[] {
  return Array.isArray(value) && value.every(isSuggestion);
}

const demoMetrics = {
  revenue: "₹24,860",
  orders: "438",
  conversion: "3.42%",
  roas: "4.8×",
};

function getErrorMessage(value: unknown, fallback: string) {
  return value instanceof Error ? value.message : fallback;
}

export default function DashboardPage() {
  const router = useRouter();
  const [stores, setStores] = useState<Store[]>([]);
  const [store, setStore] = useState<Store | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [upgradePlan, setUpgradePlan] = useState<SubscriptionPlan | null>(null);
  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number | null>(
    null,
  );
  const [isStoreMenuOpen, setIsStoreMenuOpen] = useState(false);
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [integration, setIntegration] = useState<StoreIntegration | null>(null);
  const [emptyStoreSampleEligible, setEmptyStoreSampleEligible] = useState(false);
  const [sampleDataActive, setSampleDataActive] = useState(false);
  const [sampleBannerDismissed, setSampleBannerDismissed] = useState(false);
  const [cogsFinancials, setCogsFinancials] =
    useState<CogsFinancials | null>(null);
  const [autoSyncing, setAutoSyncing] = useState(false);
  const [authorizingAmazon, setAuthorizingAmazon] = useState(false);
  const [authorizationError, setAuthorizationError] = useState<string | null>(null);
  const [quickStoreUrl, setQuickStoreUrl] = useState("");
  const [savingStoreUrl, setSavingStoreUrl] = useState(false);
  const [storeSyncError, setStoreSyncError] = useState<string | null>(null);
  const [storeSyncNotice, setStoreSyncNotice] = useState<string | null>(null);
  const [storeSyncVersion, setStoreSyncVersion] = useState(0);

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [applyError, setApplyError] = useState<string | null>(null);

  const [dockPrompt, setDockPrompt] = useState<string | null>(null);
  const [isCogsModalOpen, setIsCogsModalOpen] = useState(false);
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [creditModalAction, setCreditModalAction] = useState<string>();
  const [creditModalRemaining, setCreditModalRemaining] = useState<number>();
  const [dismissedEmptyBalanceKey, setDismissedEmptyBalanceKey] =
    useState<string | null>(null);
  const [creditConfirmation, setCreditConfirmation] =
    useState<CreditConfirmationRequest | null>(null);
  const [dateRange, setDateRange] = useState<DateRange>("7D");
  const analyzingRef = useRef(false);
  const quickStoreInputRef = useRef<HTMLInputElement>(null);
  const creditConfirmationResolver = useRef<
    ((decision: CreditConfirmationDecision) => void) | null
  >(null);

  const demoMode = store?.platform === "Demo Store";
  const totalCreditsRemaining = subscription
    ? subscription.ai_messages_limit < 0
      ? Number.POSITIVE_INFINITY
      : Math.max(
          0,
          subscription.ai_messages_limit - subscription.ai_messages_used,
        ) + Math.max(0, subscription.bonus_credits ?? 0)
    : null;
  const hasNoCredits =
    totalCreditsRemaining !== null && totalCreditsRemaining <= 0;
  const creditBalanceKey = subscription
    ? `${subscription.ai_messages_used}:${subscription.ai_messages_limit}:${subscription.bonus_credits ?? 0}`
    : "";
  const showEmptyCreditLock =
    hasNoCredits && dismissedEmptyBalanceKey !== creditBalanceKey;

  const requestCreditConfirmation = useCallback(
    (request: CreditConfirmationRequest) =>
      new Promise<CreditConfirmationDecision>((resolve, reject) => {
        if (creditConfirmationResolver.current) {
          reject(new Error("Finish the open credit confirmation first."));
          return;
        }
        creditConfirmationResolver.current = resolve;
        setCreditConfirmation(request);
      }),
    [],
  );

  const resolveCreditConfirmation = useCallback(
    (decision: CreditConfirmationDecision) => {
      const resolve = creditConfirmationResolver.current;
      creditConfirmationResolver.current = null;
      setCreditConfirmation(null);
      resolve?.(decision);
    },
    [],
  );

  const handleConsumeCredits = useCallback(
    async (cost: number, actionName: string) => {
      const result = await consumeCredits(
        cost,
        actionName,
        requestCreditConfirmation,
      );
      if (!result.consumed) {
        if (result.reason === "insufficient") {
          setCreditModalAction(result.actionName);
          setCreditModalRemaining(result.remainingCredits);
          setCreditModalOpen(true);
        }
        return false;
      }

      setSubscription((current) =>
        current
          ? {
              ...current,
              ai_messages_used: result.balance.aiMessagesUsed,
              ai_messages_limit: result.balance.aiMessagesLimit,
              bonus_credits: result.balance.bonusCredits,
            }
          : current,
      );
      return true;
    },
    [requestCreditConfirmation],
  );

  const requestAI = useCallback(async (payload: Record<string, unknown>) => {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();
    if (error) throw error;
    if (!session) throw new Error("Your session has expired. Sign in again.");

    const response = await fetch("/api/cofounder", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(payload),
    });
    const result: unknown = await response.json();
    if (!isRecord(result)) throw new Error("Invalid AI response.");
    if (!response.ok) {
      const message =
        typeof result.error === "string" ? result.error : "AI request failed.";
      throw new Error(message);
    }
    return result;
  }, []);

  const integrationRef = useRef<StoreIntegration | null>(null);
  const hasFetchedRef = useRef(false);

  useEffect(() => {
    integrationRef.current = integration;
  }, [integration]);

  const analyzeStore = useCallback(
    async (storeContext: Store) => {
      if (analyzingRef.current) return;
      analyzingRef.current = true;
      setAnalyzing(true);
      setAnalysisError(null);
      try {
        const result = await requestAI({
          mode: "analyze",
          store: storeContext,
          metrics: integrationRef.current || {},
        });
        if (!isSuggestionArray(result.suggestions)) {
          throw new Error("Invalid store suggestions.");
        }
        setSuggestions(result.suggestions);
      } catch (error) {
        const msg = getErrorMessage(error, "Could not analyze store.");
        if (msg.includes("429") || msg.toLowerCase().includes("quota")) {
          setAnalysisError(
            "Gemini free-tier rate limit reached. Wait 60 seconds and click Refresh."
          );
        } else {
          setAnalysisError(msg);
        }
      } finally {
        analyzingRef.current = false;
        setAnalyzing(false);
      }
    },
    [requestAI]
  );

  const triggerSilentSpApiSync = useCallback(async (storeId: string) => {
    try {
      setAutoSyncing(true);
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      const res = await fetch("/api/integrations/amazon/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ storeId }),
      });
      if (res.ok) {
        const { data: updatedInt } = await supabase
          .from("store_integrations")
          .select("*")
          .eq("user_id", session.user.id)
          .eq("store_id", storeId)
          .eq("platform", "amazon")
          .maybeSingle();
        if (updatedInt) {
          const updatedIntegration = updatedInt as StoreIntegration;
          setIntegration(updatedIntegration);
          integrationRef.current = updatedIntegration;
        }
      }
    } catch {
      // Fail silently in background if SP-API sandbox is still pending approval
    } finally {
      setAutoSyncing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadStore() {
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

        const { data: subscriptionData, error: subscriptionError } =
          await supabase
            .from("user_subscriptions")
            .select(
              "plan, status, trial_ends_at, ai_messages_used, ai_messages_limit, bonus_credits, max_stores",
            )
            .eq("user_id", user.id)
            .maybeSingle();
        if (subscriptionError) throw subscriptionError;
        if (!subscriptionData || subscriptionData.plan === "none") {
          router.replace("/#pricing");
          return;
        }

        const { data: storeRows, error: storesError } = await supabase
          .from("stores")
          .select("id, store_name, platform, store_url")
          .eq("user_id", user.id);
        if (storesError) throw storesError;
        if (storeRows.length === 0) {
          router.push("/onboarding");
          return;
        }
        if (active) {
          const dashboardStores = storeRows.map((row) => ({
            id: row.id,
            name: row.store_name,
            platform: row.platform,
            url: row.store_url,
          }));
          const connectedStore = dashboardStores[0];
          setSubscription(subscriptionData);
          setTrialDaysRemaining(
            subscriptionData.trial_ends_at
              ? Math.max(
                  0,
                  Math.ceil(
                    (new Date(subscriptionData.trial_ends_at).getTime() -
                      Date.now()) /
                      (24 * 60 * 60 * 1000),
                  ),
                )
              : null,
          );
          setStores(dashboardStores);
          setStore(connectedStore);
          setQuickStoreUrl(connectedStore.url ?? "");

          const { data: intData, error: integrationError } = await supabase
            .from("store_integrations")
            .select("*")
            .eq("user_id", user.id)
            .eq("store_id", connectedStore.id)
            .eq("platform", "amazon")
            .maybeSingle();
          if (integrationError) throw integrationError;

          const [
            { count: skuCount, error: skuCountError },
            { data: transactionData, error: transactionError },
          ] = await Promise.all([
            supabase
              .from("sku_master")
              .select("sku", { count: "exact", head: true })
              .eq("user_id", user.id),
            supabase
              .from("store_diagnostics")
              .select("report_type")
              .eq("user_id", user.id)
              .eq("report_type", "transactions")
              .maybeSingle(),
          ]);
          if (skuCountError) throw skuCountError;
          if (transactionError) throw transactionError;

          const integrationRow = intData as StoreIntegration | null;
          const hasIntegrationSalesData = Boolean(
            integrationRow &&
              (Number(integrationRow.gross_sales ?? 0) > 0 ||
                Number(integrationRow.orders_count ?? 0) > 0 ||
                [
                  integrationRow.daily_metrics,
                  integrationRow.daily_sales,
                  integrationRow.sales_data,
                  integrationRow.daily_data,
                ].some((data) => Array.isArray(data) && data.length > 0)),
          );
          setEmptyStoreSampleEligible(
            (skuCount ?? 0) === 0 &&
              !transactionData &&
              !hasIntegrationSalesData,
          );

          if (intData) {
            const row = integrationRow as StoreIntegration;
            setIntegration(row);
            integrationRef.current = row;

            const hasToken = Boolean(row.refresh_token);
            const lastSyncMs = row.last_synced_at
              ? new Date(row.last_synced_at).getTime()
              : 0;
            const sixHoursMs = 6 * 60 * 60 * 1000;
            if (hasToken && Date.now() - lastSyncMs > sixHoursMs) {
              void triggerSilentSpApiSync(connectedStore.id);
            }
          }

          if (!hasFetchedRef.current) {
            hasFetchedRef.current = true;
            void analyzeStore(connectedStore);
          }
        }
      } catch (error) {
        if (active) {
          setStoreError(getErrorMessage(error, "Could not load store."));
        }
      } finally {
        if (active) {
          setLoadingStore(false);
        }
      }
    }
    void loadStore();
    return () => {
      active = false;
    };
  }, [analyzeStore, router, triggerSilentSpApiSync]);

  async function handleSelectStore(nextStore: Store) {
    setStore(nextStore);
    setQuickStoreUrl(nextStore.url ?? "");
    setStoreSyncError(null);
    setStoreSyncNotice(null);
    setIntegration(null);
    integrationRef.current = null;
    setSampleDataActive(false);
    setEmptyStoreSampleEligible(false);
    setStoreError(null);
    setIsStoreMenuOpen(false);

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Your session has expired. Sign in again.");

      const { data: integrationData, error } = await supabase
        .from("store_integrations")
        .select("*")
        .eq("user_id", user.id)
        .eq("store_id", nextStore.id)
        .eq("platform", "amazon")
        .maybeSingle();
      if (error) throw error;
      if (integrationData) {
        const row = integrationData as StoreIntegration;
        setIntegration(row);
        integrationRef.current = row;
      }
      hasFetchedRef.current = false;
      void analyzeStore(nextStore);
    } catch (error) {
      setStoreError(getErrorMessage(error, "Could not load the selected store."));
    }
  }
  async function approveSuggestion(suggestion: Suggestion) {
    if (!store || applyingId) return;
    setApplyingId(suggestion.id);
    setApplyError(null);
    try {
      if (!(await handleConsumeCredits(3, "Approve move"))) return;
      const result = await requestAI({ mode: "apply", store, suggestion });
      if (result?.applied !== true) throw new Error("Suggestion not applied.");
      setAppliedIds((current) => [...current, suggestion.id]);
    } catch (error) {
      setApplyError(getErrorMessage(error, "Could not apply change."));
    } finally {
      setApplyingId(null);
    }
  }

  async function handleQuickStoreSync(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || savingStoreUrl) return;
    setSavingStoreUrl(true);
    setStoreSyncError(null);
    setStoreSyncNotice(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) throw new Error("Your session has expired. Sign in again.");

      const response = await fetch("/api/integrations/amazon/preview-store", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          storeUrl: quickStoreUrl.trim(),
          storeId: store.id,
        }),
      });
      const result: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(result) ||
        typeof result.storeName !== "string" ||
        typeof result.marketplace !== "string" ||
        !Array.isArray(result.detectedAsins) ||
        !isRecord(result.integration)
      ) {
        throw new Error(
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Could not sync this Amazon storefront.",
        );
      }

      const syncedStore = {
        ...store,
        name: result.storeName,
        platform: "Amazon" as const,
        url: quickStoreUrl.trim(),
      };
      const syncedIntegration: StoreIntegration = {
        ...(integrationRef.current ?? {}),
        ...result.integration,
      };
      setStore(syncedStore);
      setStores((current) =>
        current.map((item) =>
          item.id === syncedStore.id ? syncedStore : item,
        ),
      );
      setIntegration(syncedIntegration);
      integrationRef.current = syncedIntegration;
      setQuickStoreUrl(quickStoreUrl.trim());
      setSampleDataActive(false);
      setEmptyStoreSampleEligible(false);
      setStoreSyncNotice(
        `Storefront linked · ${result.marketplace} · ${result.detectedAsins.length} ASIN${result.detectedAsins.length === 1 ? "" : "s"} added`,
      );
      setStoreSyncVersion((version) => version + 1);
      void analyzeStore(syncedStore);
    } catch (error) {
      setStoreSyncError(
        getErrorMessage(error, "Could not sync this Amazon storefront."),
      );
    } finally {
      setSavingStoreUrl(false);
    }
  }

  function focusQuickStoreSync() {
    quickStoreInputRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    quickStoreInputRef.current?.focus({ preventScroll: true });
  }

  if (loadingStore) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090B] text-zinc-400">
        <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Loading command center...
      </main>
    );
  }

  if (storeError || !store || !subscription) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090B] px-6 text-zinc-400">
        <section className="max-w-lg rounded-2xl border border-zinc-800 bg-[#111113] p-8 text-center">
          <CircleHelp className="mx-auto h-8 w-8 text-zinc-400" />
          <h1 className="mt-4 text-xl font-semibold text-white">
            Your store isn’t ready yet
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            {storeError ??
              (!subscription
                ? "Your plan could not be loaded."
                : "Connect a store to continue.")}
          </p>
          <Link
            href={!subscription ? "/#pricing" : "/onboarding"}
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950"
          >
            {subscription ? "Connect your store" : "Choose a plan"}{" "}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </main>
    );
  }

  const storeId = String(integration?.store_id || store.id);
  const storeName = store.name;
  const storeCount = stores.length;
  const storeLimitReached = storeCount >= subscription.max_stores;
  const isStarterPlan = subscription.plan === "starter";
  const hasGrowthFeatures =
    subscription.plan === "growth" || subscription.plan === "scale";
  const planBadgeText =
    isStarterPlan
      ? `STARTER PLAN • ${subscription.ai_messages_used}/${subscription.ai_messages_limit} AI CREDITS`
      : subscription.status === "trialing" && trialDaysRemaining !== null
        ? `${subscription.plan.toUpperCase()} TRIAL • ${trialDaysRemaining} DAYS LEFT`
        : `${subscription.plan.toUpperCase()} PLAN`;
  const hasAutoSyncToken = Boolean(integration?.refresh_token);
  const isLiveAmazon = !demoMode && Boolean(integration?.is_connected);
  const daysInRange = Number.parseInt(dateRange, 10);
  const sampleDailyMetrics = mockStoreData.dailyMetrics.slice(-daysInRange);

  async function handleAuthorizeAmazon() {
    setAuthorizingAmazon(true);
    setAuthorizationError(null);
    setStoreSyncError(null);
    try {
      if (!store) throw new Error("No store is selected.");
      const storeUrl = quickStoreUrl.trim();
      if (!storeUrl) throw new Error("Enter your Amazon store link first.");

      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) throw new Error("Your session has expired. Sign in again.");

      const { error: storeUpdateError } = await supabase
        .from("stores")
        .update({
          store_url: storeUrl,
          platform: "Amazon",
        })
        .eq("id", store.id)
        .eq("user_id", session.user.id);
      if (storeUpdateError) throw storeUpdateError;

      const amazonStore = {
        ...store,
        platform: "Amazon" as const,
        url: storeUrl,
      };
      setStore(amazonStore);
      setStores((current) =>
        current.map((item) =>
          item.id === amazonStore.id ? amazonStore : item,
        ),
      );
      setQuickStoreUrl(storeUrl);

      const response = await fetch("/api/integrations/amazon/authorize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ storeId: amazonStore.id }),
      });
      const result: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(result) ||
        typeof result.authorizationUrl !== "string"
      ) {
        throw new Error(
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Could not start Amazon authorization.",
        );
      }

      window.location.href = result.authorizationUrl;
    } catch (error) {
      setAuthorizationError(
        getErrorMessage(error, "Could not start Amazon authorization."),
      );
      setAuthorizingAmazon(false);
    }
  }

  const sampleGrossRevenue = sampleDailyMetrics.reduce(
    (total, point) => total + point.grossSales,
    0,
  );
  const sampleNetProfit = sampleDailyMetrics.reduce(
    (total, point) => total + point.netProfit,
    0,
  );
  const usesSampleMetrics = demoMode || sampleDataActive;
  const grossRevenue = demoMode
    ? 24860
    : sampleDataActive
      ? sampleGrossRevenue
      : isLiveAmazon
      ? Number(integration?.gross_sales || 0)
      : 0;
  const trueNetProfit = sampleDataActive
    ? sampleNetProfit
    : cogsFinancials
    ? grossRevenue -
      cogsFinancials.costOfGoods -
      cogsFinancials.shippingCost -
      cogsFinancials.adSpend
    : null;

  const metricCards = [
    {
      label: "Gross sales",
      value: usesSampleMetrics
        ? sampleDataActive
          ? `₹${sampleGrossRevenue.toLocaleString("en-IN")}`
          : demoMetrics.revenue
        : isLiveAmazon
        ? `₹${Number(integration?.gross_sales || 0).toLocaleString()}`
        : "—",
      change: usesSampleMetrics
        ? "Sample data"
        : isLiveAmazon
          ? "Last 7 days"
          : "Awaiting data",
      icon: BarChart3,
    },
    {
      label: "Orders",
      value: usesSampleMetrics
        ? demoMetrics.orders
        : isLiveAmazon
        ? String(integration?.orders_count ?? 0)
        : "—",
      change: usesSampleMetrics
        ? "Sample data"
        : isLiveAmazon
          ? "Last 7 days"
          : "Awaiting data",
      icon: ShoppingBag,
    },
    {
      label: "Conversion rate",
      value: usesSampleMetrics
        ? demoMetrics.conversion
        : isLiveAmazon && integration?.conversion_rate
        ? `${integration.conversion_rate}%`
        : "—",
      change: usesSampleMetrics ? "Sample data" : "From report",
      icon: TrendingUp,
    },
    {
      label: "Marketing ROAS",
      value: usesSampleMetrics
        ? demoMetrics.roas
        : isLiveAmazon && integration?.marketing_roas
        ? `${integration.marketing_roas}×`
        : "—",
      change: usesSampleMetrics ? "Sample data" : "From report",
      icon: ArrowUpRight,
    },
    {
      label: "True Net Profit",
      value: sampleDataActive
        ? `₹${sampleNetProfit.toLocaleString("en-IN")}`
        : demoMode
          ? "₹6,215"
        : isLiveAmazon
          ? trueNetProfit === null
            ? "Loading…"
            : `₹${trueNetProfit.toLocaleString("en-IN", {
                maximumFractionDigits: 2,
              })}`
          : "—",
      change: "Gross sales − COGS − shipping − ad spend",
      icon: TrendingUp,
    },
  ];

  const rawDailyData =
    integration?.daily_metrics ??
    integration?.daily_sales ??
    integration?.sales_data ??
    integration?.daily_data;

  let chartData: DailyMetricPoint[] = [];
  if (sampleDataActive) {
    chartData = sampleDailyMetrics.map((point) => ({
      date: point.date,
      grossSales: point.grossSales,
      netProfit: point.netProfit,
    }));
  } else if (Array.isArray(rawDailyData)) {
    chartData = rawDailyData
      .flatMap((point: unknown) => {
        if (!isRecord(point)) return [];
        const date = String(point.date || point.day || point.period || "");
        if (!date) return [];
        return [{
          date,
          grossSales: Number(
            point.grossSales ?? point.gross_sales ?? point.sales ?? point.revenue ?? 0
          ),
          netProfit: Number(point.netProfit ?? point.net_profit ?? point.profit ?? 0),
        }];
      })
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-daysInRange);
  }

  if (chartData.length === 0) {
    const totalSales = demoMode
      ? 24860
      : Number(integration?.gross_sales || 0);
    const totalProfit = demoMode
      ? 6215
      : Number(integration?.net_profit || integration?.total_net_profit || totalSales * 0.2);
    const now = new Date();
    chartData = Array.from({ length: daysInRange }, (_, index) => {
      const date = new Date(now);
      date.setDate(now.getDate() - (daysInRange - 1 - index));
      const weight = 0.8 + ((index * 7) % 5) * 0.1;
      return {
        date: date.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
        }),
        grossSales: Math.round((totalSales / daysInRange) * weight),
        netProfit: Math.round((totalProfit / daysInRange) * weight),
      };
    });
  }

  if (!demoMode && !sampleDataActive && cogsFinancials) {
    const chartGrossSales = chartData.reduce(
      (total, point) => total + point.grossSales,
      0,
    );
    const chartDeductions =
      cogsFinancials.costOfGoods +
      cogsFinancials.shippingCost +
      cogsFinancials.adSpend;
    chartData = chartData.map((point) => ({
      ...point,
      netProfit:
        chartGrossSales > 0
          ? point.grossSales -
            chartDeductions * (point.grossSales / chartGrossSales)
          : 0,
    }));
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-300">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-zinc-800/80 bg-[#0C0C0E] px-5 py-6 lg:flex">
        <Link href="/" className="text-lg font-bold tracking-tight text-white">
          NetBrief
        </Link>
        <div className="relative mt-8">
          <button
            type="button"
            aria-expanded={isStoreMenuOpen}
            onClick={() => setIsStoreMenuOpen((open) => !open)}
            className="flex w-full items-center gap-3 rounded-xl border border-zinc-800 bg-[#111113] p-3 text-left"
          >
            <ShoppingBag className="h-4 w-4 shrink-0 text-violet-300" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-white">
                {store.name}
              </span>
              <span className="block text-xs text-zinc-500">
                {store.platform} · {storeCount}/{subscription.max_stores} stores
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-zinc-500" />
          </button>
          {isStoreMenuOpen && (
            <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-xl border border-zinc-800 bg-zinc-950 p-1 shadow-xl">
              {stores.map((availableStore) => (
                <button
                  key={availableStore.id}
                  type="button"
                  onClick={() => void handleSelectStore(availableStore)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                    availableStore.id === store.id
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-300 hover:bg-zinc-900"
                  }`}
                >
                  <span className="block truncate font-medium">
                    {availableStore.name}
                  </span>
                  <span className="mt-0.5 block text-zinc-500">
                    {availableStore.platform}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <nav className="mt-8 space-y-1">
          <a
            href="#overview"
            className="flex items-center gap-3 rounded-lg bg-zinc-800/70 px-3 py-2.5 text-sm font-medium text-white"
          >
            <LayoutDashboard className="h-4 w-4" /> Overview
          </a>
          <a
            href="#diagnostics"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-zinc-900 hover:text-white"
          >
            <BarChart3 className="h-4 w-4" /> 6-in-1 Diagnostics
          </a>
          <a
            href="#suggestions"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-zinc-900 hover:text-white"
          >
            <Sparkles className="h-4 w-4" /> AI suggestions
          </a>
        </nav>
        <div className="mt-auto">
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
          >
            <Settings2 className="h-3.5 w-3.5" /> Store settings
          </Link>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-zinc-800/80 bg-[#09090B]/90 backdrop-blur-md">
          <div className="mx-auto flex min-h-16 max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-white">
                NetBrief Command Center
              </p>
              <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-indigo-200">
                {planBadgeText}
              </span>
              {subscription?.plan !== "scale" && (
                <button
                  type="button"
                  onClick={() =>
                    setUpgradePlan(
                      subscription?.plan === "growth" ? "scale" : "growth",
                    )
                  }
                  className="text-xs font-medium text-zinc-400 underline decoration-zinc-600 underline-offset-4 hover:text-white"
                >
                  Upgrade
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasAutoSyncToken && (
                <button
                  type="button"
                  onClick={() => void triggerSilentSpApiSync(store.id)}
                  disabled={autoSyncing}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${autoSyncing ? "animate-spin" : ""}`}
                  />
                  {autoSyncing ? "Syncing Amazon..." : "Sync Amazon Now"}
                </button>
              )}
              {storeLimitReached ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-amber-300">
                    Upgrade plan to connect more stores
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setUpgradePlan(
                        subscription.plan === "growth" ? "scale" : "growth",
                      )
                    }
                    className="rounded-lg border border-amber-500/30 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/10"
                  >
                    Upgrade
                  </button>
                </div>
              ) : (
                <Link
                  href="/onboarding?addStore=1"
                  className="inline-flex h-9 items-center rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20"
                >
                  Add store · {storeCount}/{subscription.max_stores}
                </Link>
              )}
              <Link
                href="/onboarding"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-800 px-3 text-xs text-zinc-300 hover:bg-zinc-900"
              >
                <Settings2 className="h-3.5 w-3.5" /> Store settings
              </Link>
            </div>
          </div>
        </header>

        <main
          id="overview"
          className="mx-auto max-w-[1440px] space-y-8 px-5 py-8 sm:px-8"
        >
          {integration?.sync_mode === "public_preview" && (
            <section className="flex flex-col gap-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.05] p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-3xl text-sm leading-6 text-zinc-200">
                Storefront connected! Click here to authorize read-only Seller
                Central access (10 sec) to unlock live Orders, FBA Fees &amp; True
                Net Profit automatically.
              </p>
              <button
                type="button"
                onClick={() => void handleAuthorizeAmazon()}
                disabled={authorizingAmazon}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-300 px-4 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {authorizingAmazon ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                {authorizingAmazon ? "Opening Amazon..." : "Authorize Amazon"}
              </button>
              {authorizationError && (
                <p role="alert" className="w-full text-xs text-red-300">
                  {authorizationError}
                </p>
              )}
            </section>
          )}

          {emptyStoreSampleEligible && !sampleBannerDismissed && (
            <section className="flex flex-col gap-4 rounded-2xl border border-indigo-500/25 bg-indigo-500/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" />
                <div>
                  <p className="text-sm font-medium text-white">
                    New store connected? Explore your Command Center with
                    sample store data while you prepare your CSVs
                  </p>
                  {sampleDataActive && (
                    <p className="mt-1 text-xs text-indigo-200/80">
                      Sample data is active and will be replaced when you import
                      a CSV.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSampleDataActive(true)}
                  disabled={sampleDataActive}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-indigo-400 px-3.5 text-xs font-semibold text-zinc-950 transition hover:bg-indigo-300 disabled:cursor-default disabled:bg-indigo-400/70"
                >
                  {sampleDataActive ? "Sample Data Loaded" : "Load Sample Data"}
                </button>
                <button
                  type="button"
                  onClick={() => setSampleBannerDismissed(true)}
                  aria-label="Dismiss sample data banner"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/5 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          <section>
            <h1 className="text-2xl font-semibold text-white sm:text-3xl">
              Good to see you. Let’s grow {store.name}.
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Click any diagnostic card below to inspect SKU profit leaks, wasted ad spend, stockout risks, and return defects.
            </p>
          </section>

          <section
            aria-labelledby="quick-store-sync-title"
            className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-[#151719] to-[#101113] p-5 shadow-lg shadow-black/10 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2
                  id="quick-store-sync-title"
                  className="text-base font-semibold text-white sm:text-lg"
                >
                  Quick Store Sync — Paste Your Amazon Store Link
                </h2>
                <p className="mt-1 text-xs leading-5 text-zinc-400">
                  Link a public storefront for an instant catalog preview. Authorize Amazon for private sales and fee data.
                </p>
              </div>
              {integration?.sync_mode === "public_preview" && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  Storefront linked
                </span>
              )}
            </div>

            <form
              onSubmit={(event) => void handleQuickStoreSync(event)}
              className="mt-5 grid gap-3 xl:grid-cols-[minmax(0,1fr)_auto_auto]"
            >
              <label className="sr-only" htmlFor="quick-amazon-store-url">
                Amazon storefront or product link
              </label>
              <input
                ref={quickStoreInputRef}
                id="quick-amazon-store-url"
                type="url"
                value={quickStoreUrl}
                onChange={(event) => setQuickStoreUrl(event.target.value)}
                placeholder="Paste your Amazon storefront or product link (e.g., https://amazon.in...)"
                required
                className="h-11 min-w-0 rounded-xl border border-zinc-700 bg-zinc-950/80 px-3.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/15"
              />
              <button
                type="submit"
                disabled={savingStoreUrl || !quickStoreUrl.trim()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingStoreUrl ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : null}
                {savingStoreUrl ? "Syncing..." : "Sync Store Link →"}
              </button>
              <button
                type="button"
                onClick={() => void handleAuthorizeAmazon()}
                disabled={authorizingAmazon}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {authorizingAmazon ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4 text-emerald-300" />
                )}
                Authorize Live Sales &amp; Fees (1-Click Amazon Login)
              </button>
              {(storeSyncError || storeSyncNotice || authorizationError) && (
                <p
                  role={storeSyncError || authorizationError ? "alert" : "status"}
                  className={`text-xs xl:col-span-3 ${
                    storeSyncError || authorizationError
                      ? "text-rose-300"
                      : "text-emerald-300"
                  }`}
                >
                  {storeSyncError || authorizationError || storeSyncNotice}
                </p>
              )}
            </form>
          </section>

          <section
            aria-label="WhatsApp plan features"
            className="grid gap-3 md:grid-cols-2"
          >
            {[
              {
                name: "WhatsApp Store Alerts",
                detail: "Plan access for store alerts and daily brief sync.",
              },
              {
                name: "WhatsApp Chat",
                detail: "Plan access for chatting with your NetBrief operator.",
              },
            ].map((feature) => (
              <article
                key={feature.name}
                className="flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-[#111113] p-4"
              >
                <div>
                  <h2 className="text-sm font-medium text-white">
                    {feature.name}
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500">{feature.detail}</p>
                </div>
                {hasGrowthFeatures ? (
                  <span className="shrink-0 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
                    Included
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setUpgradePlan("growth")}
                    className="shrink-0 rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[10px] font-semibold text-zinc-200 hover:border-zinc-500"
                  >
                    Upgrade to Growth
                  </button>
                )}
              </article>
            ))}
          </section>

          {hasGrowthFeatures && <DigestSetupCard />}

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {metricCards.map(({ label, value, change, icon: Icon }) => (
              <article
                key={label}
                className="rounded-2xl border border-zinc-800 bg-[#111113] p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-zinc-400">{label}</p>
                  <Icon className="h-4 w-4 text-zinc-400" />
                </div>
                <p className="mt-4 text-2xl font-semibold text-white">{value}</p>
                <p className="mt-2 flex items-center gap-1 text-xs text-zinc-500">
                  {demoMode ? (
                    <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  )}
                  {change}
                </p>
              </article>
            ))}
          </section>

          <CogsManager
            key={storeSyncVersion}
            onFinancialsChange={setCogsFinancials}
          />

          <SalesProfitChart
            data={chartData}
            range={dateRange}
            onRangeChange={setDateRange}
          />

          <div id="diagnostics">
            <AmazonDiagnosticsPanel
              storeId={String(integration?.store_id || store.id)}
              sampleMode={sampleDataActive}
              isAutoSynced={hasAutoSyncToken}
              lastSyncedAt={integration?.last_synced_at || null}
              onAskAi={(promptText) => setDockPrompt(promptText)}
              onApplyNegativeKeywords={() =>
                handleConsumeCredits(2, "Apply Negative Keywords to Amazon")
              }
              onDiagnosticsUpdated={async () => {
                setSampleDataActive(false);
                setEmptyStoreSampleEligible(false);
                if (!store) return;
                const supabase = createSupabaseBrowserClient();
                const {
                  data: { user },
                } = await supabase.auth.getUser();
                if (user) {
                  const { data: intData } = await supabase
                    .from("store_integrations")
                    .select("*")
                    .eq("user_id", user.id)
                    .eq("store_id", store.id)
                    .eq("platform", "amazon")
                    .maybeSingle();
                  if (intData) {
                    const row = intData as StoreIntegration;
                    setIntegration(row);
                    integrationRef.current = row;
                  }
                }
                void analyzeStore(store);
              }}
            />
          </div>

          <section id="suggestions">
            <article className="rounded-2xl border border-zinc-800 bg-[#111113] p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    AI actionable suggestions
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    Ranked by money saved and operational risk prevented.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => store && void analyzeStore(store)}
                  disabled={analyzing}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 px-3 text-xs text-zinc-300 hover:bg-zinc-900"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${analyzing ? "animate-spin" : ""}`}
                  />
                  {analyzing ? "Analyzing..." : "Refresh"}
                </button>
              </div>

              {analysisError && (
                <p className="mb-3 rounded-lg bg-rose-950/40 p-3 text-xs text-rose-300">
                  {analysisError}
                </p>
              )}
              {applyError && (
                <p className="mb-3 rounded-lg bg-rose-950/40 p-3 text-xs text-rose-300">
                  {applyError}
                </p>
              )}

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium text-white">
                      Connect Store Integration
                    </h3>
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-300">
                      Quick setup
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-zinc-400">
                    Paste your public Amazon store link to populate your catalog and Competitor Price Radar.
                  </p>
                  <button
                    type="button"
                    onClick={focusQuickStoreSync}
                    className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-400 px-3 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300"
                  >
                    Connect Store Integration
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium text-white">
                      Upload SKU COGS and Lead Times
                    </h3>
                    <span className="rounded-full bg-violet-500/10 px-2.5 py-0.5 text-[11px] text-violet-300">
                      High impact
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-zinc-400">
                    Add unit costs and replenishment lead times to unlock accurate net profit and stockout calculations.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsCogsModalOpen(true)}
                    className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-zinc-950"
                  >
                    Upload SKU COGS
                  </button>
                </div>
                {suggestions.length === 0 ? (
                  <p className="py-6 text-xs text-zinc-500">
                    Import an Amazon report via Data Sources above to generate SKU-specific profit and ad recommendations.
                  </p>
                ) : (
                  suggestions.map((item) => {
                    const applied = appliedIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-medium text-white">
                            {item.title}
                          </h3>
                          <span className="rounded-full bg-violet-500/10 px-2.5 py-0.5 text-[11px] text-violet-300">
                            {item.impact}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-zinc-400">
                          {item.detail}
                        </p>
                        <button
                          type="button"
                          onClick={() => void approveSuggestion(item)}
                          disabled={applied || applyingId === item.id}
                          className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-zinc-950 disabled:opacity-60"
                        >
                          {applied ? (
                            <>
                              <Check className="h-3.5 w-3.5" /> Done
                            </>
                          ) : applyingId === item.id ? (
                            "Applying..."
                          ) : (
                            <>
                              Approve move
                              <span className="rounded-full bg-zinc-200/15 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500">
                                3 credits
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </article>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <DigestAlertsCard storeId={storeId} storeName={storeName} />
            <CompetitorAlertsCard
              key={storeSyncVersion}
              storeId={storeId}
              onTrackAsin={() => handleConsumeCredits(3, "Track ASIN")}
            />
          </div>
        </main>
      </div>

      <CogsUploadModal
        isOpen={isCogsModalOpen}
        onClose={() => setIsCogsModalOpen(false)}
        storeId={String(integration?.store_id || store.id)}
        onSuccess={() => void analyzeStore(store)}
      />

      <CreditUpgradeModal
        isOpen={creditModalOpen || showEmptyCreditLock}
        isExhausted={hasNoCredits}
        actionName={creditModalOpen ? creditModalAction : undefined}
        remainingCredits={
          creditModalOpen
            ? creditModalRemaining
            : totalCreditsRemaining ?? 0
        }
        onClose={() => {
          setCreditModalOpen(false);
          if (hasNoCredits) {
            setDismissedEmptyBalanceKey(creditBalanceKey);
          }
        }}
        onUpgrade={() =>
          setUpgradePlan(
            subscription?.plan === "growth" ? "scale" : "growth",
          )
        }
      />
      <UpgradeModal
        plan={upgradePlan}
        currency="INR"
        onClose={() => setUpgradePlan(null)}
      />

      {creditConfirmation && (
        <CreditConfirmationModal
          isOpen
          actionName={creditConfirmation.actionName}
          cost={creditConfirmation.cost}
          remainingCredits={creditConfirmation.remainingCredits}
          onConfirm={(alwaysAllow) =>
            resolveCreditConfirmation({ confirmed: true, alwaysAllow })
          }
          onCancel={() =>
            resolveCreditConfirmation({ confirmed: false, alwaysAllow: false })
          }
        />
      )}

      {/* Floating Bottom-Right Voice + Text NetBrief Dock */}
      <FloatingCofounderDock
        storeContext={store}
        aiMessagesUsed={subscription.ai_messages_used}
        aiMessagesLimit={subscription.ai_messages_limit}
        bonusCredits={subscription.bonus_credits ?? 0}
        onConsumeCredits={handleConsumeCredits}
        externalPrompt={dockPrompt}
        onClearExternalPrompt={() => setDockPrompt(null)}
      />
    </div>
  );
}