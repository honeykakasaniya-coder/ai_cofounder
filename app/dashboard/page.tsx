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
  Bell,
  ChevronDown,
  CircleHelp,
  Link2,
  LoaderCircle,
  LockKeyhole,
  Plus,
  RefreshCw,
  Settings2,
  ShoppingBag,
  Sparkles,
  Sun,
  Moon,
  X,
} from "lucide-react";
import {
  createSupabaseBrowserClient,
  type StorePlatform,
} from "@/lib/supabase/client";
import AmazonDiagnosticsPanel from "@/components/AmazonDiagnosticsPanel";
import FloatingCofounderDock from "@/components/FloatingCofounderDock";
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
  const [csvFallbackRequest, setCsvFallbackRequest] = useState(0);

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
      if (subscription?.plan === "scale") return true;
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
    [requestCreditConfirmation, subscription?.plan],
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
    async (storeContext: Store, chargeCredits = false) => {
      if (analyzingRef.current) return;
      analyzingRef.current = true;
      setAnalyzing(true);
      setAnalysisError(null);
      try {
        if (chargeCredits && !(await handleConsumeCredits(3, "Deep store audit"))) {
          return;
        }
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
    [handleConsumeCredits, requestAI],
  );

  const triggerSilentSpApiSync = useCallback(async (storeId: string) => {
    try {
      setAutoSyncing(true);
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      const [{ data: selectedStore }, { data: savedIntegration }] =
        await Promise.all([
          supabase
            .from("stores")
            .select("store_url")
            .eq("id", storeId)
            .eq("user_id", session.user.id)
            .maybeSingle(),
          supabase
            .from("store_integrations")
            .select("*")
            .eq("user_id", session.user.id)
            .eq("store_id", storeId)
            .eq("platform", "amazon")
            .maybeSingle(),
        ]);

      if (selectedStore?.store_url) {
        await fetch("/api/integrations/amazon/preview-store", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            storeUrl: selectedStore.store_url,
            storeId,
          }),
        });
      }

      if (savedIntegration?.refresh_token) {
      const res = await fetch("/api/integrations/amazon/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ storeId }),
      });
      if (res.ok) {
        setStoreSyncNotice("Amazon store data synced.");
      }
      }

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
      setStoreSyncVersion((version) => version + 1);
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
        if (authError?.name === "AuthSessionMissingError") {
          router.replace("/login");
          return;
        }
        if (authError) throw authError;
        if (!user) {
          router.replace("/login");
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
          router.replace("/onboarding");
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
            void triggerSilentSpApiSync(connectedStore.id);
          } else {
            setActivePanel("sync");
            void triggerSilentSpApiSync(connectedStore.id);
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
        void triggerSilentSpApiSync(nextStore.id);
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
      if (!(await handleConsumeCredits(2, "Approve move"))) return;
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
      void triggerSilentSpApiSync(syncedStore.id);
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
      <main
        aria-busy="true"
        aria-label="Loading command center"
        className="min-h-screen bg-[#F1F5F9] dark:bg-[#121418]"
      >
        <span className="sr-only">Loading command center...</span>
        <header className="h-16 border-b border-slate-200 bg-white/90 dark:border-white/[0.08] dark:bg-[#161920]/90">
          <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-6">
            <div className="h-5 w-24 animate-pulse rounded bg-slate-200 dark:bg-white/[0.08]" />
            <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-100 dark:bg-white/[0.06]" />
          </div>
        </header>
        <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="h-7 w-48 animate-pulse rounded bg-slate-200 dark:bg-white/[0.08]" />
              <div className="h-4 w-64 animate-pulse rounded bg-slate-100 dark:bg-white/[0.06]" />
            </div>
            <div className="hidden h-9 w-32 animate-pulse rounded-lg bg-slate-100 dark:bg-white/[0.06] sm:block" />
          </div>
          <section
            aria-label="Dashboard metrics loading"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-white/[0.08] dark:bg-[#1A1D24]"
              >
                <div className="h-4 w-24 animate-pulse rounded bg-slate-100 dark:bg-white/[0.06]" />
                <div className="mt-5 h-8 w-32 animate-pulse rounded bg-slate-200 dark:bg-white/[0.08]" />
                <div className="mt-3 h-3 w-20 animate-pulse rounded bg-slate-100 dark:bg-white/[0.06]" />
              </div>
            ))}
          </section>
          <section
            aria-label="Dashboard diagnostics loading"
            className="grid gap-4 lg:grid-cols-2"
          >
            {[0, 1].map((panel) => (
              <div
                key={panel}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-white/[0.08] dark:bg-[#1A1D24]"
              >
                <div className="h-5 w-48 animate-pulse rounded bg-slate-200 dark:bg-white/[0.08]" />
                <div className="mt-5 space-y-3">
                  {[0, 1, 2].map((row) => (
                    <div
                      key={row}
                      className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.06]"
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>
        </div>
      </main>
    );
  }

  if (storeError || !store || !subscription) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F1F5F9] px-6 text-slate-600 dark:bg-[#121418] dark:text-slate-400">
        <section className="max-w-lg rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
          <CircleHelp className="mx-auto h-8 w-8 text-[#1E3A8A] dark:text-blue-400" />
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
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 text-sm font-semibold text-white hover:bg-[#172554]"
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
  const planBadgeText =
    subscription.plan === "scale"
      ? "Unlimited credits"
      : isStarterPlan
    ? `${subscription.ai_messages_limit - subscription.ai_messages_used} / 10 credits left today`
    : subscription.plan === "growth"
      ? `${subscription.ai_messages_limit - subscription.ai_messages_used} / 150 credits left today`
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
      <div>
        {/* Clean Top Header with Quick Drawer Toggles */}
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#161920]/90">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
            <div className="flex min-w-0 items-center gap-3 whitespace-nowrap">
              <Link
                href="/"
                className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100"
              >
                NetBrief
              </Link>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={isStoreMenuOpen}
                  onClick={() => setIsStoreMenuOpen((open) => !open)}
                  className="inline-flex h-9 max-w-48 items-center gap-2 rounded-lg border border-slate-200/90 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.07]"
                >
                  <ShoppingBag className="h-3.5 w-3.5 shrink-0 text-[#1E3A8A] dark:text-blue-400" />
                  <span className="truncate">{store.name}</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
                {isStoreMenuOpen && (
                  <div className="absolute left-0 top-full z-30 mt-2 min-w-full rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-white/[0.08] dark:bg-[#1A1D24]">
                    {stores.map((availableStore) => (
                      <button
                        key={availableStore.id}
                        type="button"
                        onClick={() => void handleSelectStore(availableStore)}
                        className={`w-full rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                          availableStore.id === store.id
                            ? "bg-blue-950/5 font-semibold text-[#1E3A8A] dark:bg-blue-500/10 dark:text-blue-300"
                            : "text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-[#242832]"
                        }`}
                      >
                        <span className="block truncate">{availableStore.name}</span>
                        <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-500">
                          {availableStore.platform}
                        </span>
                      </button>
                    ))}
                    {!storeLimitReached && (
                      <Link
                        href="/onboarding?addStore=1"
                        className="mt-1 block rounded-lg border-t border-slate-100 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-400 dark:hover:bg-[#242832]"
                      >
                        + Add store
                      </Link>
                    )}
                  </div>
                )}
              </div>
              <span className="rounded-full border border-blue-900/15 bg-blue-950/5 px-2.5 py-0.5 text-xs font-medium text-[#1E3A8A] dark:border-blue-300/20 dark:bg-blue-500/10 dark:text-blue-300">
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
                  className="text-xs font-medium text-[#1E3A8A] hover:text-[#172554] hover:underline dark:text-blue-300 dark:hover:text-blue-200"
                >
                  Upgrade
                </button>
              )}
            </div>

            {/* Compact Action Toolbar (Replaces heavy stacked setup cards) */}
            <div
              aria-busy={autoSyncing}
              className="flex shrink-0 items-center gap-2"
            >
              <button
                type="button"
                onClick={() =>
                  setActivePanel((p) => (p === "sync" ? "none" : "sync"))
                }
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
                  activePanel === "sync"
                    ? "border-blue-900/15 bg-blue-950/5 text-[#1E3A8A] dark:border-blue-300/20 dark:bg-blue-500/10 dark:text-blue-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
                }`}
              >
                <Link2 className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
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
                    ? "border-blue-900/15 bg-blue-950/5 text-[#1E3A8A] dark:border-blue-300/20 dark:bg-blue-500/10 dark:text-blue-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
                }`}
              >
                <Bell className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
                8:00 AM Digest
              </button>

              <button
                type="button"
                onClick={() =>
                  setActivePanel((p) => (p === "cogs" ? "none" : "cogs"))
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#172554]"
              >
                <Plus className="h-3.5 w-3.5" />
                SKU COGS
              </button>

              <Link
                href="/onboarding"
                aria-label="Settings"
                title="Settings"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
              >
                <Settings2 className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </header>

        <main
          id="overview"
          className="mx-auto max-w-6xl space-y-8 px-6 py-8"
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
                Finish linking read-only Seller Central access to pull live orders, FBA fees, and true daily net profit.
              </p>
              <button
                type="button"
                onClick={() => void handleAuthorizeAmazon()}
                disabled={authorizingAmazon}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 text-xs font-semibold text-white transition hover:bg-[#172554] disabled:opacity-70"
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
            <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08] dark:bg-[#1A1D24]">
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
                  className="inline-flex h-8 items-center justify-center rounded-lg bg-[#1E3A8A] px-3 text-xs font-semibold text-white transition hover:bg-[#172554] disabled:opacity-60"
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
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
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
                  className="h-10 min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-900 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-[#161920] dark:focus:border-blue-400"
                />
                <button
                  type="submit"
                  disabled={savingStoreUrl || !quickStoreUrl.trim()}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 text-xs font-semibold text-white transition hover:bg-[#172554] disabled:opacity-60"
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
                <button
                  type="button"
                  onClick={() =>
                    setCsvFallbackRequest((request) => request + 1)
                  }
                  className="justify-self-start text-xs font-medium text-slate-500 underline-offset-4 hover:text-slate-700 hover:underline dark:text-slate-400 dark:hover:text-slate-200 lg:col-span-3"
                >
                  Manual CSV fallback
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
            <section className="relative rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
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
                    className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#172554]"
                  >
                    Upgrade to Growth
                  </button>
                </div>
              )}
              {isStarterPlan && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-2xl bg-background/70 px-4 text-center backdrop-blur-sm">
                  <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white/80 text-slate-700 dark:border-white/[0.12] dark:bg-[#1A1D24] dark:text-slate-200">
                    <LockKeyhole className="h-4 w-4" />
                  </span>
                  <button
                    type="button"
                    onClick={() => setUpgradePlan("growth")}
                    className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#172554]"
                  >
                    Unlock with 30-Day Free Trial
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Collapsible Panel: SKU COGS Manager */}
          {activePanel === "cogs" && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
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
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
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

          {/* 3. Store Profit & Margin Audit */}
          <div id="diagnostics">
            <AmazonDiagnosticsPanel
              key={storeSyncVersion}
              storeId={String(integration?.store_id || store.id)}
              sampleMode={sampleDataActive}
              isAutoSynced={hasAutoSyncToken}
              lastSyncedAt={integration?.last_synced_at || null}
              csvFallbackRequest={csvFallbackRequest}
              plan={subscription.plan}
              onUpgrade={() => setUpgradePlan("growth")}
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
                void analyzeStore(store, true);
              }}
            />
          </div>

          {/* 4. Priority Profit Actions */}
          <section
            id="suggestions"
            className="relative rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Priority Profit Actions
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Ranked by estimated profit impact and risk reduction.
                </p>
              </div>
              <button
                type="button"
                onClick={() => store && void analyzeStore(store, true)}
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
                          <span className="rounded-full border border-blue-900/15 bg-blue-950/5 px-2.5 py-0.5 text-[11px] font-medium text-[#1E3A8A] dark:border-blue-300/20 dark:bg-blue-500/10 dark:text-blue-300">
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
                        className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-[#1E3A8A] px-3.5 text-xs font-semibold text-white transition hover:bg-[#172554] disabled:bg-slate-100 disabled:text-slate-400 dark:disabled:bg-[#242832] dark:disabled:text-slate-500"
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
            {isStarterPlan && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-2xl bg-background/70 px-4 text-center backdrop-blur-sm">
                <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white/80 text-slate-700 dark:border-white/[0.12] dark:bg-[#1A1D24] dark:text-slate-200">
                  <LockKeyhole className="h-4 w-4" />
                </span>
                <button
                  type="button"
                  onClick={() => setUpgradePlan("growth")}
                  className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#172554]"
                >
                  Unlock with 30-Day Free Trial
                </button>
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

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
        aria-pressed={isDarkMode}
        className="fixed bottom-5 left-5 z-30 inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/85 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur-md opacity-80 transition hover:opacity-100 hover:border-slate-300 hover:text-slate-900 dark:border-white/[0.08] dark:bg-[#1A1D24]/85 dark:text-slate-400 dark:hover:text-white"
      >
        {isDarkMode ? (
          <>
            <Sun className="h-3.5 w-3.5" />
            <span>Light</span>
          </>
        ) : (
          <>
            <Moon className="h-3.5 w-3.5" />
            <span>Dark</span>
          </>
        )}
      </button>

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