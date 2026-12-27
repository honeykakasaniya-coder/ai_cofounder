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
  Bell,
  Check,
  ChevronDown,
  CircleHelp,
  LayoutDashboard,
  Link2,
  LoaderCircle,
  Plus,
  RefreshCw,
  Settings2,
  ShoppingBag,
  Sparkles,
  Sun,
  Moon,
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

  // Clean collapsible drawers to eliminate clutter
  const [activePanel, setActivePanel] = useState<
    "none" | "sync" | "cogs" | "digest"
  >("none");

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
  const [isDarkMode, setIsDarkMode] = useState(false);
  const analyzingRef = useRef(false);
  const quickStoreInputRef = useRef<HTMLInputElement>(null);
  const creditConfirmationResolver = useRef<
    ((decision: CreditConfirmationDecision) => void) | null
  >(null);

  useEffect(() => {
    const darkMode = localStorage.getItem("netbrief-theme") === "dark";
    document.documentElement.classList.toggle("dark", darkMode);
    if (darkMode) {
      window.setTimeout(() => setIsDarkMode(true), 0);
    }
  }, []);

  const toggleTheme = () => {
    const nextDarkMode = !isDarkMode;
    setIsDarkMode(nextDarkMode);
    document.documentElement.classList.toggle("dark", nextDarkMode);
    localStorage.setItem("netbrief-theme", nextDarkMode ? "dark" : "light");
  };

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
            "Rate limit reached. Wait 60 seconds and click Refresh.",
          );
        } else {
          setAnalysisError(msg);
        }
      } finally {
        analyzingRef.current = false;
        setAnalyzing(false);
      }
    },
    [requestAI],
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
      // Fail silently in background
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
          } else {
            setActivePanel("sync");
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
      setStoreError(
        getErrorMessage(error, "Could not load the selected store."),
      );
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

  if (loadingStore) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F1F5F9] text-slate-500 dark:bg-[#121418] dark:text-slate-400">
        <LoaderCircle className="mr-2 h-5 w-5 animate-spin text-indigo-600 dark:text-indigo-400" />
        Loading command center...
      </main>
    );
  }

  if (storeError || !store || !subscription) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F1F5F9] px-6 text-slate-600 dark:bg-[#121418] dark:text-slate-400">
        <section className="max-w-lg rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-sm dark:border-white/[0.08] dark:bg-[#1A1D24]">
          <CircleHelp className="mx-auto h-8 w-8 text-indigo-600 dark:text-indigo-400" />
          <h1 className="mt-4 text-xl font-semibold text-slate-900 dark:text-slate-100">
            Your store isn’t ready yet
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {storeError ??
              (!subscription
                ? "Your plan could not be loaded."
                : "Connect a store to continue.")}
          </p>
          <Link
            href={!subscription ? "/#pricing" : "/onboarding"}
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {subscription ? "Connect your store" : "Choose a plan"}{" "}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </main>
    );
  }

  const storeCount = stores.length;
  const storeLimitReached = storeCount >= subscription.max_stores;
  const isStarterPlan = subscription.plan === "starter";
  const hasGrowthFeatures =
    subscription.plan === "growth" || subscription.plan === "scale";
  const planBadgeText = isStarterPlan
    ? `Starter · ${subscription.ai_messages_used}/${subscription.ai_messages_limit} credits`
    : subscription.status === "trialing" && trialDaysRemaining !== null
      ? `${subscription.plan.charAt(0).toUpperCase() + subscription.plan.slice(1)} Trial · ${trialDaysRemaining}d left`
      : `${subscription.plan.charAt(0).toUpperCase() + subscription.plan.slice(1)} Plan`;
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
      highlight: false,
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
      highlight: false,
    },
    {
      label: "Conversion rate",
      value: usesSampleMetrics
        ? demoMetrics.conversion
        : isLiveAmazon && integration?.conversion_rate
          ? `${integration.conversion_rate}%`
          : "—",
      change: usesSampleMetrics ? "Sample data" : "From report",
      highlight: false,
    },
    {
      label: "Marketing ROAS",
      value: usesSampleMetrics
        ? demoMetrics.roas
        : isLiveAmazon && integration?.marketing_roas
          ? `${integration.marketing_roas}×`
          : "—",
      change: usesSampleMetrics ? "Sample data" : "From report",
      highlight: false,
    },
    {
      label: "True Net Profit",
      value: sampleDataActive
        ? `₹${sampleNetProfit.toLocaleString("en-IN")}`
        : demoMode
          ? "₹6,215"
          : isLiveAmazon
            ? trueNetProfit === null
              ? "—"
              : `₹${trueNetProfit.toLocaleString("en-IN", {
                  maximumFractionDigits: 2,
                })}`
            : "—",
      change: "After COGS, shipping & ads",
      highlight: true,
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
        return [
          {
            date,
            grossSales: Number(
              point.grossSales ??
                point.gross_sales ??
                point.sales ??
                point.revenue ??
                0,
            ),
            netProfit: Number(
              point.netProfit ?? point.net_profit ?? point.profit ?? 0,
            ),
          },
        ];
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
      : Number(
          integration?.net_profit ||
            integration?.total_net_profit ||
            totalSales * 0.2,
        );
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
    <div className="min-h-screen bg-[#F1F5F9] text-slate-700 dark:bg-[#121418] dark:text-slate-300">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-slate-800 bg-[#0F172A] px-4 py-6 text-slate-200 dark:border-white/[0.08] dark:bg-[#0D1017]">
        <div className="flex items-center gap-2 px-2">
          <div className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
          <Link
            href="/"
            className="text-base font-bold tracking-tight text-white"
          >
            NetBrief
          </Link>
        </div>

        <div className="relative mt-7">
          <button
            type="button"
            aria-expanded={isStoreMenuOpen}
            onClick={() => setIsStoreMenuOpen((open) => !open)}
            className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-left text-white shadow-2xs transition hover:border-slate-700"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-indigo-300">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-white">
                {store.name}
              </span>
              <span className="block text-xs text-slate-400">
                {store.platform} · {storeCount}/{subscription.max_stores}
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
          {isStoreMenuOpen && (
            <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-xl border border-slate-800 bg-slate-900 p-1.5 shadow-lg">
              {stores.map((availableStore) => (
                <button
                  key={availableStore.id}
                  type="button"
                  onClick={() => void handleSelectStore(availableStore)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                    availableStore.id === store.id
                      ? "bg-indigo-600 font-semibold text-white"
                      : "text-slate-400 hover:bg-slate-800/70 hover:text-white"
                  }`}
                >
                  <span className="block truncate">{availableStore.name}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">
                    {availableStore.platform}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <nav className="mt-7 space-y-1">
          <a
            href="#overview"
            className="flex items-center gap-3 rounded-lg bg-indigo-600 px-3 py-2.5 text-sm font-medium text-white"
          >
            <LayoutDashboard className="h-4 w-4" /> Overview
          </a>
          <a
            href="#diagnostics"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-slate-800/70 hover:text-white"
          >
            <BarChart3 className="h-4 w-4" /> 6-in-1 Diagnostics
          </a>
          <a
            href="#suggestions"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-slate-800/70 hover:text-white"
          >
            <Sparkles className="h-4 w-4" /> AI Suggestions
          </a>
        </nav>

        <div className="mt-auto space-y-2 border-t border-slate-800 pt-4">
          <Link
            href="/onboarding"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition hover:bg-slate-800/70 hover:text-white"
          >
            <Settings2 className="h-3.5 w-3.5" /> Store settings
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-60">
        {/* Clean Top Header with Quick Drawer Toggles */}
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#161920]/90">
          <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Command Center
              </p>
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:border-indigo-400/30 dark:bg-indigo-500/15 dark:text-indigo-300">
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
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700 hover:underline dark:text-indigo-300 dark:hover:text-indigo-200"
                >
                  Upgrade
                </button>
              )}
            </div>

            {/* Compact Action Toolbar (Replaces heavy stacked setup cards) */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setActivePanel((p) => (p === "sync" ? "none" : "sync"))
                }
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
                  activePanel === "sync"
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
                }`}
              >
                <Link2 className="h-3.5 w-3.5 text-indigo-600" />
                {integration?.sync_mode === "public_preview" || isLiveAmazon
                  ? "Store Linked"
                  : "Link Store"}
              </button>

              <button
                type="button"
                onClick={() =>
                  setActivePanel((p) => (p === "digest" ? "none" : "digest"))
                }
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
                  activePanel === "digest"
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
                }`}
              >
                <Bell className="h-3.5 w-3.5 text-indigo-600" />
                8:00 AM Digest
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  isDarkMode ? "Switch to light mode" : "Switch to dark mode"
                }
                aria-pressed={isDarkMode}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832] dark:hover:text-white"
              >
                {isDarkMode ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setActivePanel((p) => (p === "cogs" ? "none" : "cogs"))
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                SKU COGS
              </button>

              {hasAutoSyncToken && (
                <button
                  type="button"
                  onClick={() => void triggerSilentSpApiSync(store.id)}
                  disabled={autoSyncing}
                  title="Sync Amazon SP-API"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300/80 bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${autoSyncing ? "animate-spin text-blue-600" : ""}`}
                  />
                </button>
              )}

              {!storeLimitReached && (
                <Link
                  href="/onboarding?addStore=1"
                  className="inline-flex h-9 items-center rounded-lg border border-slate-300/80 bg-[#F8FAFC] px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
                >
                  + Store ({storeCount}/{subscription.max_stores})
                </Link>
              )}
            </div>
          </div>
        </header>

        <main
          id="overview"
          className="mx-auto max-w-6xl space-y-8 px-5 py-8 sm:px-8"
        >
          {/* Title Row */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Good to see you. Let’s grow {store.name}.
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Track net margin, wasted ad spend, and inventory risks in one calm view.
              </p>
            </div>
          </div>

          {/* Subtle Authorization Prompt if in Preview Mode */}
          {integration?.sync_mode === "public_preview" && (
            <section className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-blue-400/20 dark:bg-blue-500/10">
              <p className="text-sm text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-blue-900 dark:text-blue-200">
                  Storefront connected.
                </span>{" "}
                Authorize read-only Seller Central access to unlock live Orders,
                FBA Fees &amp; True Net Profit.
              </p>
              <button
                type="button"
                onClick={() => void handleAuthorizeAmazon()}
                disabled={authorizingAmazon}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-70"
              >
                {authorizingAmazon ? (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5" />
                )}
                {authorizingAmazon ? "Opening Amazon..." : "Authorize Amazon"}
              </button>
            </section>
          )}

          {/* Sample Data Onboarding Banner */}
          {emptyStoreSampleEligible && !sampleBannerDismissed && (
            <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08] dark:bg-[#1A1D24]">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    New store connected? Preview your dashboard with sample data.
                  </p>
                  {sampleDataActive && (
                    <p className="text-xs text-blue-600 dark:text-blue-300">
                      Sample data is active and will clear automatically when you import a CSV.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSampleDataActive(true)}
                  disabled={sampleDataActive}
                  className="inline-flex h-8 items-center justify-center rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {sampleDataActive ? "Sample Loaded" : "Load Sample Data"}
                </button>
                <button
                  type="button"
                  onClick={() => setSampleBannerDismissed(true)}
                  aria-label="Dismiss sample data banner"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#242832] dark:hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {/* Collapsible Panel: Store Link Sync */}
          {activePanel === "sync" && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/[0.08] dark:bg-[#1A1D24]">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Quick Store Sync — Amazon Store Link
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Paste a public storefront link for instant catalog preview, or authorize live Seller Central data.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePanel("none")}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#242832] dark:hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={(event) => void handleQuickStoreSync(event)}
                className="mt-4 grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_auto_auto]"
              >
                <input
                  ref={quickStoreInputRef}
                  type="url"
                  value={quickStoreUrl}
                  onChange={(event) => setQuickStoreUrl(event.target.value)}
                  placeholder="https://www.amazon.in/stores/..."
                  required
                  className="h-10 min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-[#161920]"
                />
                <button
                  type="submit"
                  disabled={savingStoreUrl || !quickStoreUrl.trim()}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingStoreUrl ? "Syncing..." : "Sync Store Link"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleAuthorizeAmazon()}
                  disabled={authorizingAmazon}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300/80 bg-[#F8FAFC] px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-300 dark:hover:bg-[#242832]"
                >
                  1-Click Amazon Login
                </button>
                {(storeSyncError || storeSyncNotice || authorizationError) && (
                  <p
                    className={`text-xs lg:col-span-3 ${
                      storeSyncError || authorizationError
                        ? "text-rose-600"
                        : "text-blue-600 dark:text-blue-300"
                    }`}
                  >
                    {storeSyncError || authorizationError || storeSyncNotice}
                  </p>
                )}
              </form>
            </section>
          )}

          {/* Collapsible Panel: Unified WhatsApp & 8:00 AM Profit Digest */}
          {activePanel === "digest" && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/[0.08] dark:bg-[#1A1D24]">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    WhatsApp Alerts &amp; 8:00 AM Daily Profit Digest
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Configure morning briefings and real-time Buy Box alerts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePanel("none")}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#242832] dark:hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {hasGrowthFeatures ? (
                <DigestSetupCard />
              ) : (
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-[#161920]">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    WhatsApp daily profit digests and instant alerts are included on the Growth plan.
                  </p>
                  <button
                    type="button"
                    onClick={() => setUpgradePlan("growth")}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Upgrade to Growth
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Collapsible Panel: SKU COGS Manager */}
          {activePanel === "cogs" && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/[0.08] dark:bg-[#1A1D24]">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Unit Economics &amp; COGS
                </span>
                <button
                  type="button"
                  onClick={() => setActivePanel("none")}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#242832] dark:hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <CogsManager
                key={storeSyncVersion}
                onFinancialsChange={setCogsFinancials}
              />
            </section>
          )}

          {/* 1. Single Unified Top KPI Bar (Replaces 5 heavy boxes) */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-white/[0.08] dark:bg-[#1A1D24]">
            <div className="grid grid-cols-2 divide-y divide-slate-100 dark:divide-white/[0.06] sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
              {metricCards.map(({ label, value, change, highlight }) => (
                <div
                  key={label}
                  className="p-5 transition hover:bg-slate-50/70 dark:hover:bg-[#20242D]"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
                  <p
                    className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
                      highlight
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    {value}
                  </p>
                  <p className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500">
                    {demoMode ? (
                      <ArrowUpRight className="h-3 w-3 text-blue-600" />
                    ) : (
                      <ArrowDownRight className="h-3 w-3 text-slate-400" />
                    )}
                    {change}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Gross Sales vs Net Profit Trend */}
          <section>
            <SalesProfitChart
              data={chartData}
              range={dateRange}
              onRangeChange={setDateRange}
            />
          </section>

          {/* 3. 6-in-1 Amazon Profit & Risk Diagnostics */}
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

          {/* 4. Deduplicated AI Actionable Suggestions */}
          <section
            id="suggestions"
            className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/[0.08] dark:bg-[#1A1D24]"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  AI Actionable Suggestions
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Ranked by money saved and operational risk prevented.
                </p>
              </div>
              <button
                type="button"
                onClick={() => store && void analyzeStore(store)}
                disabled={analyzing}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300/80 bg-[#F8FAFC] px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-300 dark:hover:bg-[#242832]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${analyzing ? "animate-spin text-blue-600" : ""}`}
                />
                {analyzing ? "Analyzing..." : "Refresh"}
              </button>
            </div>

            {analysisError && (
              <p className="mb-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {analysisError}
              </p>
            )}
            {applyError && (
              <p className="mb-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {applyError}
              </p>
            )}

            {suggestions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center dark:border-white/[0.08] dark:bg-[#161920]">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Import an Amazon report via Diagnostics above to generate SKU-specific profit and ad recommendations.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 dark:divide-white/[0.06] dark:border-white/[0.08]">
                {suggestions.map((item) => {
                  const applied = appliedIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-3 p-4 transition hover:bg-slate-50/70 dark:hover:bg-[#20242D] sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {item.title}
                          </h3>
                          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:border-indigo-400/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                            {item.impact}
                          </span>
                        </div>
                        <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                          {item.detail}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void approveSuggestion(item)}
                        disabled={applied || applyingId === item.id}
                        className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 dark:disabled:bg-[#242832] dark:disabled:text-slate-500"
                      >
                        {applied
                          ? "Applied"
                          : applyingId === item.id
                            ? "Applying..."
                            : "Approve Move"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>

      {/* Modals & Floating Operator Dock */}
      

      <CreditUpgradeModal
        isOpen={creditModalOpen || showEmptyCreditLock}
        isExhausted={hasNoCredits}
        actionName={creditModalOpen ? creditModalAction : undefined}
        remainingCredits={
          creditModalOpen
            ? creditModalRemaining
            : (totalCreditsRemaining ?? 0)
        }
        onClose={() => {
          setCreditModalOpen(false);
          if (hasNoCredits) {
            setDismissedEmptyBalanceKey(creditBalanceKey);
          }
        }}
        onUpgrade={() =>
          setUpgradePlan(subscription?.plan === "growth" ? "scale" : "growth")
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