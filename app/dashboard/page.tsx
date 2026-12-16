"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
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
} from "lucide-react";
import {
  createSupabaseBrowserClient,
  type StorePlatform,
} from "@/lib/supabase/client";
import AmazonDiagnosticsPanel from "@/components/AmazonDiagnosticsPanel";
import FloatingCofounderDock from "@/components/FloatingCofounderDock";
import CogsUploadModal from "@/components/CogsUploadModal";
import DigestAlertsCard from "@/components/DigestAlertsCard";
import CompetitorAlertsCard from "@/components/CompetitorAlertsCard";
import SalesProfitChart, {
  type DailyMetricPoint,
} from "@/components/SalesProfitChart";

type Store = {
  id: string;
  name: string;
  platform: StorePlatform;
  url: string | null;
};

type StoreIntegration = Record<string, unknown> & {
  store_id?: string | null;
  refresh_token?: string | null;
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
  const [store, setStore] = useState<Store | null>(null);
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [integration, setIntegration] = useState<StoreIntegration | null>(null);
  const [autoSyncing, setAutoSyncing] = useState(false);

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [applyError, setApplyError] = useState<string | null>(null);

  const [dockPrompt, setDockPrompt] = useState<string | null>(null);
  const [isCogsModalOpen, setIsCogsModalOpen] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>("7D");

  const demoMode = store?.platform === "Demo Store";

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
      if (analyzing) return;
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
        setAnalyzing(false);
      }
    },
    [analyzing, requestAI]
  );

  const triggerSilentSpApiSync = useCallback(async () => {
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
      });
      if (res.ok) {
        const { data: updatedInt } = await supabase
          .from("store_integrations")
          .select("*")
          .eq("user_id", session.user.id)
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
        const { data, error } = await supabase
          .from("stores")
          .select("id, store_name, platform, store_url")
          .eq("user_id", user.id)
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          router.push("/onboarding");
          return;
        }
        if (active) {
          const connectedStore = {
            id: data.id,
            name: data.store_name,
            platform: data.platform,
            url: data.store_url,
          };
          setStore(connectedStore);

          const { data: intData } = await supabase
            .from("store_integrations")
            .select("*")
            .eq("user_id", user.id)
            .eq("platform", "amazon")
            .maybeSingle();

          if (intData) {
            const row = intData as StoreIntegration;
            setIntegration(row);
            integrationRef.current = row;

            const hasToken = Boolean(row.refresh_token);
            const lastSyncMs = row.last_synced_at
              ? new Date(row.last_synced_at).getTime()
              : 0;
            const sixHoursMs = 6 * 60 * 60 * 1000;
            if (hasToken && Date.now() - lastSyncMs > sixHoursMs) {
              void triggerSilentSpApiSync();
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
  async function approveSuggestion(suggestion: Suggestion) {
    if (!store || applyingId) return;
    setApplyingId(suggestion.id);
    setApplyError(null);
    try {
      const result = await requestAI({ mode: "apply", store, suggestion });
      if (result?.applied !== true) throw new Error("Suggestion not applied.");
      setAppliedIds((current) => [...current, suggestion.id]);
    } catch (error) {
      setApplyError(getErrorMessage(error, "Could not apply change."));
    } finally {
      setApplyingId(null);
    }
  }

  if (loadingStore) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090B] text-zinc-400">
        <LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Loading command center...
      </main>
    );
  }

  if (storeError || !store) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090B] px-6 text-zinc-400">
        <section className="max-w-lg rounded-2xl border border-zinc-800 bg-[#111113] p-8 text-center">
          <CircleHelp className="mx-auto h-8 w-8 text-zinc-400" />
          <h1 className="mt-4 text-xl font-semibold text-white">
            Your store isn’t ready yet
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            {storeError ?? "Connect a store to continue."}
          </p>
          <Link
            href="/onboarding"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950"
          >
            Connect your store <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </main>
    );
  }

  const storeId = String(integration?.store_id || store.id);
  const storeName = store.name;
  const hasAutoSyncToken = Boolean(integration?.refresh_token);
  const isLiveAmazon = !demoMode && Boolean(integration?.is_connected);

  const metricCards = [
    {
      label: "Gross sales",
      value: demoMode
        ? demoMetrics.revenue
        : isLiveAmazon
        ? `₹${Number(integration?.gross_sales || 0).toLocaleString()}`
        : "—",
      change: isLiveAmazon ? "Last 7 days" : "Awaiting data",
      icon: BarChart3,
    },
    {
      label: "Orders",
      value: demoMode
        ? demoMetrics.orders
        : isLiveAmazon
        ? String(integration?.orders_count ?? 0)
        : "—",
      change: isLiveAmazon ? "Last 7 days" : "Awaiting data",
      icon: ShoppingBag,
    },
    {
      label: "Conversion rate",
      value: demoMode
        ? demoMetrics.conversion
        : isLiveAmazon && integration?.conversion_rate
        ? `${integration.conversion_rate}%`
        : "—",
      change: "From report",
      icon: TrendingUp,
    },
    {
      label: "Marketing ROAS",
      value: demoMode
        ? demoMetrics.roas
        : isLiveAmazon && integration?.marketing_roas
        ? `${integration.marketing_roas}×`
        : "—",
      change: "From report",
      icon: ArrowUpRight,
    },
  ];

  const daysInRange = Number.parseInt(dateRange, 10);
  const rawDailyData =
    integration?.daily_metrics ??
    integration?.daily_sales ??
    integration?.sales_data ??
    integration?.daily_data;

  let chartData: DailyMetricPoint[] = [];
  if (Array.isArray(rawDailyData)) {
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

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-300">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-zinc-800/80 bg-[#0C0C0E] px-5 py-6 lg:flex">
        <Link href="/" className="text-lg font-bold tracking-tight text-white">
          CoFounder.ai
        </Link>
        <div className="mt-8 flex items-center gap-3 rounded-xl border border-zinc-800 bg-[#111113] p-3">
          <ShoppingBag className="h-4 w-4 text-violet-300" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{store.name}</p>
            <p className="text-xs text-zinc-500">{store.platform}</p>
          </div>
          <ChevronDown className="h-4 w-4 text-zinc-500" />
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
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 sm:px-8">
            <p className="text-sm font-semibold text-white">
              AI Co-Founder Command Center
            </p>
            <div className="flex items-center gap-3">
              {hasAutoSyncToken && (
                <button
                  type="button"
                  onClick={() => void triggerSilentSpApiSync()}
                  disabled={autoSyncing}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${autoSyncing ? "animate-spin" : ""}`}
                  />
                  {autoSyncing ? "Syncing Amazon..." : "Sync Amazon Now"}
                </button>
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
          <section>
            <h1 className="text-2xl font-semibold text-white sm:text-3xl">
              Good to see you. Let’s grow {store.name}.
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Click any diagnostic card below to inspect SKU profit leaks, wasted ad spend, stockout risks, and return defects.
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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

          <SalesProfitChart
            data={chartData}
            range={dateRange}
            onRangeChange={setDateRange}
          />

          <div id="diagnostics">
            <AmazonDiagnosticsPanel
              storeId={String(integration?.store_id || store.id)}
              isAutoSynced={hasAutoSyncToken}
              lastSyncedAt={integration?.last_synced_at || null}
              onAskAi={(promptText) => setDockPrompt(promptText)}
              onDiagnosticsUpdated={async () => {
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
                            "Approve move"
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
            <CompetitorAlertsCard storeId={storeId} />
          </div>
        </main>
      </div>

      <CogsUploadModal
        isOpen={isCogsModalOpen}
        onClose={() => setIsCogsModalOpen(false)}
        storeId={String(integration?.store_id || store.id)}
        onSuccess={() => void analyzeStore(store)}
      />

      {/* Floating Bottom-Right Voice + Text AI Co-Founder Dock */}
      <FloatingCofounderDock
        storeContext={store}
        externalPrompt={dockPrompt}
        onClearExternalPrompt={() => setDockPrompt(null)}
      />
    </div>
  );
}