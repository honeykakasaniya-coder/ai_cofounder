"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bot,
  Check,
  ChevronDown,
  CircleHelp,
  Headphones,
  LayoutDashboard,
  LoaderCircle,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Settings2,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  createSupabaseBrowserClient,
  type StorePlatform,
} from "@/lib/supabase/client";
import ConnectAmazonButton from "@/components/ConnectAmazonButton";

type Store = {
  name: string;
  platform: StorePlatform;
  url: string | null;
};

type Suggestion = {
  id: string;
  title: string;
  detail: string;
  impact: string;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type RecognitionResult = {
  transcript: string;
};

type RecognitionEvent = {
  results: ArrayLike<ArrayLike<RecognitionResult>>;
};

type SpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type WindowWithSpeech = Window & {
  SpeechRecognition?: new () => SpeechRecognition;
  webkitSpeechRecognition?: new () => SpeechRecognition;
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

const demoMetrics = {
  revenue: "$24,860",
  orders: "438",
  conversion: "3.42%",
  roas: "4.8×",
};

const chartBars = [
  { day: "Mon", value: 42 },
  { day: "Tue", value: 58 },
  { day: "Wed", value: 47 },
  { day: "Thu", value: 72 },
  { day: "Fri", value: 62 },
  { day: "Sat", value: 88 },
  { day: "Sun", value: 76 },
];

const initialChat: ChatMessage[] = [
  {
    role: "assistant",
    content:
      "Hey, I’m your AI co-founder. Ask me about your store, or tell me what you’re trying to improve this week.",
  },
];

function getErrorMessage(value: unknown, fallback: string) {
  return value instanceof Error ? value.message : fallback;
}

function subscribeToSpeech(_onChange: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("visibilitychange", _onChange);
  return () => window.removeEventListener("visibilitychange", _onChange);
}

function getSpeechRecognitionSupport() {
  if (typeof window === "undefined") {
    return false;
  }
  const speechWindow = window as WindowWithSpeech;
  return Boolean(
    speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition,
  );
}

function getSpeechSynthesisSupport() {
  return typeof window !== "undefined" && Boolean(window.speechSynthesis);
}

export default function DashboardPage() {
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [integration, setIntegration] = useState<{
    is_connected: boolean;
    gross_sales: number;
    orders_count: number;
    conversion_rate: number;
    marketing_roas: number;
    last_synced_at: string | null;
  } | null>(null);
  const [syncing, setSyncing] = useState(false);

  const syncAmazonStore = async () => {
    setSyncing(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const res = await fetch("/api/integrations/amazon/sync", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        const { data: updated } = await supabase
          .from("store_integrations")
          .select("*")
          .eq("user_id", session.user.id)
          .eq("platform", "amazon")
          .maybeSingle();
        if (updated) setIntegration(updated);
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleReportUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSyncing(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/integrations/amazon/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: formData,
      });

      const result = await res.json();
      if (res.ok && result.integration) {
        setIntegration(result.integration);
      } else {
        alert(result.error || "Could not parse Amazon report");
      }
    } finally {
      setSyncing(false);
    }
  };
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(initialChat);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceReplies, setVoiceReplies] = useState(true);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const voiceAvailable = useSyncExternalStore(
    subscribeToSpeech,
    getSpeechRecognitionSupport,
    () => false,
  );
  const speechAvailable = useSyncExternalStore(
    subscribeToSpeech,
    getSpeechSynthesisSupport,
    () => false,
  );

  const demoMode = store?.platform === "Demo Store";

  const requestAI = useCallback(
    async (payload: Record<string, unknown>) => {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();
      if (error) {
        throw error;
      }
      if (!session) {
        throw new Error("Your session has expired. Sign in again to continue.");
      }

      const response = await fetch("/api/cofounder", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const errorMessage =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "The AI co-founder request failed.";
        throw new Error(errorMessage);
      }
      return result;
    },
    [],
  );

  const analyzeStore = useCallback(async (storeContext: Store) => {
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const metrics = storeContext.platform === "Demo Store"
        ? {
            dataset: "sample demo metrics for the last 7 days",
            revenue: 24860,
            orders: 438,
            conversionRate: 3.42,
            marketingRoas: 4.8,
          }
        : {
            live_data_connected: false,
            note: "The store is connected, but live platform analytics are not integrated.",
          };
      const result = await requestAI({
        mode: "analyze",
        store: {
          name: storeContext.name,
          platform: storeContext.platform,
          url: storeContext.url,
        },
        metrics,
      });
      if (
        typeof result !== "object" ||
        result === null ||
        !("suggestions" in result) ||
        !Array.isArray(result.suggestions)
      ) {
        throw new Error("The AI returned an unexpected analysis response.");
      }
      if (!result.suggestions.every(isSuggestion)) {
        throw new Error("The AI returned invalid store suggestions.");
      }
      setSuggestions(result.suggestions);
    } catch (error) {
      setAnalysisError(
        getErrorMessage(error, "We couldn't analyze your store right now."),
      );
    } finally {
      setAnalyzing(false);
    }
  }, [requestAI]);

  useEffect(() => {
    let active = true;

    async function loadStore() {
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();
        if (authError) {
          throw authError;
        }
        if (!user) {
          router.push("/onboarding");
          return;
        }

        const { data, error } = await supabase
          .from("stores")
          .select("store_name, platform, store_url")
          .eq("user_id", user.id)
          .maybeSingle();
        if (error) {
          throw error;
        }
        if (!data) {
          router.push("/onboarding");
          return;
        }
        if (active) {
          const connectedStore = {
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
            setIntegration(intData);
          }
          void analyzeStore(connectedStore);
        }
      } catch (error) {
        if (active) {
          setStoreError(
            getErrorMessage(error, "We couldn't load your connected store."),
          );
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
  }, [analyzeStore, router]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (!text || !store || sending) {
      return;
    }

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: text },
    ];
    setMessages(nextMessages);
    setMessage("");
    setSending(true);
    setChatError(null);

    try {
      const result = await requestAI({
        mode: "chat",
        store: { name: store.name, platform: store.platform, url: store.url },
        messages: nextMessages.slice(-10),
      });
      if (
        typeof result !== "object" ||
        result === null ||
        !("reply" in result) ||
        typeof result.reply !== "string"
      ) {
        throw new Error("The AI returned an unexpected chat response.");
      }
      const reply = result.reply;
      setMessages((current) => [
        ...current,
        { role: "assistant", content: reply },
      ]);
      if (voiceReplies && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(result.reply));
      }
    } catch (error) {
      setChatError(getErrorMessage(error, "We couldn't send your message."));
    } finally {
      setSending(false);
    }
  }

  async function approveSuggestion(suggestion: Suggestion) {
    if (!store || applyingId) {
      return;
    }
    setApplyingId(suggestion.id);
    setApplyError(null);
    try {
      const result = await requestAI({
        mode: "apply",
        store: { name: store.name, platform: store.platform, url: store.url },
        suggestion: { title: suggestion.title, detail: suggestion.detail },
      });
      if (
        typeof result !== "object" ||
        result === null ||
        !("applied" in result) ||
        result.applied !== true
      ) {
        throw new Error("The suggestion wasn't applied.");
      }
      setAppliedIds((current) => [...current, suggestion.id]);
    } catch (error) {
      setApplyError(getErrorMessage(error, "We couldn't apply this change."));
    } finally {
      setApplyingId(null);
    }
  }

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    const speechWindow = window as WindowWithSpeech;
    const Recognition =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceError("Voice input isn't supported in this browser.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) {
        setMessage((current) => `${current}${current ? " " : ""}${transcript}`);
        setVoiceError(null);
      }
    };
    recognition.onerror = (event) => {
      setVoiceError(`Voice input failed: ${event.error}.`);
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };
    recognitionRef.current = recognition;
    setVoiceError(null);
    setListening(true);
    recognition.start();
  }

  if (loadingStore) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090B] text-zinc-400">
        <div className="flex items-center gap-3 text-sm">
          <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" />
          Loading your command center
        </div>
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
          <p role="alert" className="mt-2 text-sm leading-6 text-zinc-400">
            {storeError ?? "Connect a store to open your AI command center."}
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

  const isLiveAmazon = !demoMode && Boolean(integration?.is_connected);

  const metricCards = [
    {
      label: "Gross sales",
      value: demoMode
        ? demoMetrics.revenue
        : isLiveAmazon
          ? `₹${Number(integration?.gross_sales || 0).toLocaleString()}`
          : "—",
      change: demoMode
        ? "+12.8%"
        : isLiveAmazon
          ? "Last 7 days · Amazon"
          : "Live data unavailable",
      positive: true,
      icon: BarChart3,
    },
    {
      label: "Orders",
      value: demoMode
        ? demoMetrics.orders
        : isLiveAmazon
          ? String(integration?.orders_count ?? 0)
          : "—",
      change: demoMode
        ? "+8.2%"
        : isLiveAmazon
          ? "Last 7 days · Amazon"
          : "Connect platform analytics",
      positive: true,
      icon: ShoppingBag,
    },
    {
      label: "Conversion rate",
      value: demoMode
        ? demoMetrics.conversion
        : isLiveAmazon && integration?.conversion_rate
          ? `${integration.conversion_rate}%`
          : "—",
      change: demoMode ? "+0.4%" : "Connect platform analytics",
      positive: true,
      icon: TrendingUp,
    },
    {
      label: "Marketing ROAS",
      value: demoMode
        ? demoMetrics.roas
        : isLiveAmazon && integration?.marketing_roas
          ? `${integration.marketing_roas}×`
          : "—",
      change: demoMode ? "+0.6×" : "Connect marketing analytics",
      positive: true,
      icon: ArrowUpRight,
    },
  ];

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-300">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-zinc-800/80 bg-[#0C0C0E] px-5 py-6 lg:flex">
        <Link href="/" className="text-lg font-bold tracking-tight text-white">
          CoFounder<span className="text-zinc-500">.ai</span>
        </Link>
        <div className="mt-9 rounded-xl border border-zinc-800 bg-[#111113] px-3 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-300">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {store.name}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">{store.platform}</p>
            </div>
            <ChevronDown className="h-4 w-4 text-zinc-500" />
          </div>
        </div>
        <p className="mb-3 mt-9 px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
          Workspace
        </p>
        <nav className="space-y-1" aria-label="Dashboard navigation">
          <a
            href="#overview"
            className="flex items-center gap-3 rounded-lg bg-zinc-800/70 px-3 py-2.5 text-sm font-medium text-white"
          >
            <LayoutDashboard className="h-4 w-4" />
            Overview
          </a>
          <a
            href="#suggestions"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white"
          >
            <Sparkles className="h-4 w-4" />
            AI suggestions
          </a>
          <a
            href="#assistant"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white"
          >
            <Headphones className="h-4 w-4" />
            Co-founder chat
          </a>
        </nav>
        <div className="mt-auto rounded-xl border border-zinc-800 bg-[#111113] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
            <span
              className={`h-1.5 w-1.5 rounded-full ${demoMode ? "bg-amber-400" : "bg-zinc-500"}`}
            />
            {demoMode ? "Demo workspace" : "Store connected"}
          </div>
          <p className="mt-2 text-xs leading-5 text-zinc-500">
            {demoMode
              ? "Sample figures are for demonstration only."
              : "Live platform data and write actions aren’t integrated yet."}
          </p>
          <Link
            href="/onboarding"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Store settings
          </Link>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-zinc-800/80 bg-[#09090B]/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 sm:px-8">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-[#111113] text-violet-300 lg:hidden">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  AI Co-Founder Command Center
                </p>
                <p className="hidden text-xs text-zinc-500 sm:block">
                  Your store, your next best move.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-4">
              <span className="hidden items-center gap-2 rounded-full border border-zinc-800 bg-[#111113] px-3 py-1.5 text-xs text-zinc-400 sm:inline-flex">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${demoMode ? "bg-amber-400" : "bg-emerald-400"}`}
                />
                {demoMode ? "Demo data" : "Connected"}
              </span>
              <Link
                href="/onboarding"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-800 px-3 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Store settings
              </Link>
            </div>
          </div>
        </header>

        <main
          id="overview"
          className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10"
        >
          <section className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 text-xs font-medium text-violet-300">
                <Sparkles className="h-3.5 w-3.5" />
                YOUR AI CO-FOUNDER IS READY
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Good to see you. Let’s grow {store.name}.
              </h1>
              <p className="mt-2 text-sm text-zinc-500">
                A clear picture of your store and what to focus on next.
              </p>
            </div>
            {demoMode && (
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-amber-900/60 bg-amber-950/20 px-3 py-1.5 text-xs font-medium text-amber-300">
                <CircleHelp className="h-3.5 w-3.5" />
                Sample demo metrics
              </span>
            )}
            {!demoMode && (
            <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-300 transition">
              {syncing ? "Uploading Report..." : "Upload Amazon Report (.CSV)"}
              <input
                type="file"
                accept=".csv"
                onChange={handleReportUpload}
                disabled={syncing}
                className="hidden"
              />
            </label>
          )}
          )}
          </section>

          <section
            aria-label="Store analytics"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {metricCards.map(({ label, value, change, positive, icon: Icon }) => (
              <article
                key={label}
                className="rounded-2xl border border-zinc-800 bg-[#111113] p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-zinc-400">{label}</p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-5 text-2xl font-semibold tracking-tight text-white">
                  {value}
                </p>
                <p
                  className={`mt-2 flex items-center gap-1.5 text-xs ${demoMode && positive ? "text-emerald-400" : "text-zinc-500"}`}
                >
                  {demoMode && positive ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  )}
                  {change}
                  {demoMode && (
                    <span className="ml-1 text-zinc-600">vs. prior week</span>
                  )}
                </p>
              </article>
            ))}
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <article className="rounded-2xl border border-zinc-800 bg-[#111113] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Sales overview
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    {demoMode
                      ? "Revenue trend · last 7 days (sample data)"
                      : "Live sales data isn’t connected for this platform yet."}
                  </p>
                </div>
                <span className="rounded-lg border border-zinc-800 px-2.5 py-1 text-xs text-zinc-400">
                  Last 7 days
                </span>
              </div>
              {demoMode ? (
                <div
                  role="img"
                  aria-label="Sample revenue trend for the last seven days"
                  className="mt-7 flex h-44 items-end gap-3 border-b border-zinc-800 pb-2 sm:gap-5"
                >
                  {chartBars.map(({ day, value }, index) => (
                    <div
                      key={day}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                    >
                      <div
                        className={`w-full max-w-12 rounded-t-md ${index === 5 ? "bg-violet-400" : "bg-violet-500/40"}`}
                        style={{ height: `${value}%` }}
                      />
                      <span className="text-[10px] text-zinc-500">{day}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-7 flex h-44 items-center justify-center rounded-xl border border-dashed border-zinc-800 px-6 text-center">
                  <p className="max-w-sm text-sm leading-6 text-zinc-500">
                    Connect a platform analytics integration to see your real
                    sales trend here. No sample performance is shown for a live
                    store.
                  </p>
                </div>
              )}
            </article>

            <article className="rounded-2xl border border-zinc-800 bg-[#111113] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Marketing pulse
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    {demoMode
                      ? "Campaign performance snapshot"
                      : "Marketing data isn’t connected yet."}
                  </p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-violet-300">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              {demoMode ? (
                <div className="mt-6 space-y-5">
                  {[
                    { name: "Paid social", value: "5.2×", percent: 86 },
                    { name: "Search", value: "4.1×", percent: 68 },
                    { name: "Email", value: "8.7×", percent: 94 },
                  ].map((channel) => (
                    <div key={channel.name}>
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="text-zinc-400">{channel.name}</span>
                        <span className="font-medium text-zinc-200">
                          {channel.value} ROAS
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-violet-400"
                          style={{ width: `${channel.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-6 flex h-32 items-center justify-center rounded-xl border border-dashed border-zinc-800 px-5 text-center">
                  <p className="text-sm leading-6 text-zinc-500">
                    Link your marketing analytics to compare campaign returns.
                  </p>
                </div>
              )}
              {demoMode && (
                <p className="mt-5 text-[11px] leading-5 text-zinc-600">
                  Sample data only · campaign integrations are not connected.
                </p>
              )}
            </article>
          </section>

          <section className="mt-6 grid items-start gap-6 xl:grid-cols-[1.05fr_0.95fr]">
            <article
              id="suggestions"
              className="scroll-mt-24 rounded-2xl border border-zinc-800 bg-[#111113] p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-violet-300" />
                    <h2 className="text-base font-semibold text-white">
                      AI actionable suggestions
                    </h2>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-zinc-500">
                    Practical next steps based on the store context available.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => store && void analyzeStore(store)}
                  disabled={analyzing}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-800 px-3 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white disabled:opacity-50"
                >
                  {analyzing ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Refresh
                </button>
              </div>

              {analysisError && (
                <p
                  role="alert"
                  className="mt-5 rounded-xl border border-amber-900/60 bg-amber-950/20 px-4 py-3 text-sm leading-6 text-amber-200"
                >
                  {analysisError}
                </p>
              )}
              {analyzing && suggestions.length === 0 && (
                <div className="mt-6 flex items-center gap-3 text-sm text-zinc-500">
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Reviewing your store context…
                </div>
              )}
              {!analyzing && suggestions.length === 0 && !analysisError && (
                <p className="mt-6 text-sm text-zinc-500">
                  No suggestions yet. Refresh to ask your AI co-founder for an
                  analysis.
                </p>
              )}
              <div className="mt-5 space-y-3">
                {suggestions.map((suggestion, index) => {
                  const applied = appliedIds.includes(suggestion.id);
                  return (
                    <div
                      key={suggestion.id}
                      className="rounded-xl border border-zinc-800/90 bg-[#0D0D0F] p-4"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-xs font-semibold text-violet-300">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-medium leading-5 text-white">
                            {suggestion.title}
                          </h3>
                          <p className="mt-1.5 text-xs leading-5 text-zinc-400">
                            {suggestion.detail}
                          </p>
                          <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
                            <TrendingUp className="h-3 w-3" />
                            Potential impact: {suggestion.impact}
                          </p>
                          <button
                            type="button"
                            onClick={() => void approveSuggestion(suggestion)}
                            disabled={applied || applyingId !== null}
                            className="mt-3 inline-flex h-8 items-center gap-2 rounded-lg bg-white px-3 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-400"
                          >
                            {applyingId === suggestion.id ? (
                              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                            ) : applied ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowRight className="h-3.5 w-3.5" />
                            )}
                            {applied
                              ? "Applied in demo"
                              : "Approve & Apply Change"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {applyError && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-red-900/60 bg-red-950/20 px-4 py-3 text-xs leading-5 text-red-300"
                >
                  {applyError}
                </p>
              )}
              {demoMode && appliedIds.length > 0 && (
                <p role="status" className="mt-3 text-[11px] text-zinc-500">
                  Demo approvals are simulated; no external store was changed.
                </p>
              )}
              {!demoMode && (
                <p className="mt-4 text-[11px] leading-5 text-zinc-600">
                  Live write actions are not enabled. Recommendations can be
                  reviewed, but applying them requires a platform integration.
                </p>
              )}
            </article>

            <article
              id="assistant"
              className="scroll-mt-24 overflow-hidden rounded-2xl border border-zinc-800 bg-[#111113]"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-500/10 text-violet-300">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      AI Co-Founder
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Ready when you are
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={
                    voiceReplies ? "Turn off spoken replies" : "Turn on spoken replies"
                  }
                  aria-pressed={voiceReplies}
                  onClick={() => setVoiceReplies((current) => !current)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white"
                >
                  {voiceReplies ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div
                aria-live="polite"
                className="flex h-[315px] flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-5"
              >
                {messages.map((chatMessage, index) => (
                  <div
                    key={`${chatMessage.role}-${index}`}
                    className={`flex ${chatMessage.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-3 text-xs leading-5 ${
                        chatMessage.role === "user"
                          ? "rounded-br-md bg-violet-500/15 text-violet-100"
                          : "rounded-bl-md border border-zinc-800 bg-[#0C0C0E] text-zinc-300"
                      }`}
                    >
                      {chatMessage.content}
                    </div>
                  </div>
                ))}
                {sending && (
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                    Thinking…
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {(chatError || voiceError) && (
                <p
                  role="alert"
                  className="mx-4 mb-3 rounded-lg border border-amber-900/60 bg-amber-950/20 px-3 py-2 text-xs leading-5 text-amber-200 sm:mx-5"
                >
                  {chatError ?? voiceError}
                </p>
              )}

              <form
                onSubmit={(event) => void sendMessage(event)}
                className="border-t border-zinc-800 p-4 sm:p-5"
              >
                <div className="flex items-end gap-2 rounded-xl border border-zinc-800 bg-[#0C0C0E] p-2 focus-within:border-zinc-600">
                  <label className="sr-only" htmlFor="cofounder-message">
                    Message your AI co-founder
                  </label>
                  <textarea
                    id="cofounder-message"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    rows={1}
                    maxLength={2000}
                    placeholder="Ask about your store…"
                    className="max-h-24 min-h-9 flex-1 resize-y bg-transparent px-2 py-2 text-xs leading-5 text-white outline-none placeholder:text-zinc-600"
                  />
                  <button
                    type="button"
                    onClick={toggleListening}
                    disabled={!voiceAvailable}
                    aria-label={
                      listening ? "Stop voice input" : "Start voice input"
                    }
                    aria-pressed={listening}
                    title={
                      voiceAvailable
                        ? "Use voice input"
                        : "Voice input isn't supported in this browser"
                    }
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      listening
                        ? "bg-red-500/15 text-red-300"
                        : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                    }`}
                  >
                    {listening ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="submit"
                    disabled={!message.trim() || sending}
                    aria-label="Send message"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    {sending ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] text-zinc-600">
                  <span>
                    {voiceAvailable
                      ? "Enter to send · use the mic to speak"
                      : "Enter to send · voice input unavailable"}
                  </span>
                  <span>
                    {voiceReplies && speechAvailable ? "Voice on" : ""}
                  </span>
                </div>
              </form>
            </article>
          </section>

          <footer className="mt-8 flex flex-col gap-2 border-t border-zinc-900 pt-5 text-[11px] text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {demoMode
                ? "Demo workspace · displayed metrics are sample data."
                : `${store.platform} · live analytics and store write actions aren’t connected.`}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CircleHelp className="h-3 w-3" />
              AI suggestions should be reviewed before acting.
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
