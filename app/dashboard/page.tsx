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
import AmazonDiagnosticsPanel from "@/components/AmazonDiagnosticsPanel";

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

type RecognitionResult = { transcript: string };
type RecognitionEvent = { results: ArrayLike<ArrayLike<RecognitionResult>> };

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

const initialChat: ChatMessage[] = [
  {
    role: "assistant",
    content:
      "Hey, I’m your AI co-founder. Upload any Amazon CSV report or ask me about your margins, wasted ad spend, stockouts, or returns.",
  },
];

function getErrorMessage(value: unknown, fallback: string) {
  return value instanceof Error ? value.message : fallback;
}

function subscribeToSpeech(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("visibilitychange", onChange);
  return () => window.removeEventListener("visibilitychange", onChange);
}

function getSpeechRecognitionSupport() {
  if (typeof window === "undefined") return false;
  const w = window as WindowWithSpeech;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

function getSpeechSynthesisSupport() {
  return typeof window !== "undefined" && Boolean(window.speechSynthesis);
}

export default function DashboardPage() {
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [integration, setIntegration] = useState<any>(null);
  const [syncing, setSyncing] = useState(false);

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
 const [voiceReplies, setVoiceReplies] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const voiceAvailable = useSyncExternalStore(subscribeToSpeech, getSpeechRecognitionSupport, () => false);
  const speechAvailable = useSyncExternalStore(subscribeToSpeech, getSpeechSynthesisSupport, () => false);
  const demoMode = store?.platform === "Demo Store";

  const requestAI = useCallback(async (payload: Record<string, unknown>) => {
    const supabase = createSupabaseBrowserClient();
    const { data: { session }, error } = await supabase.auth.getSession();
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
    const result: any = await response.json();
    if (!response.ok) throw new Error(result?.error || "AI request failed.");
    return result;
  }, []);

 const integrationRef = useRef<any>(null);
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
        if (!Array.isArray(result?.suggestions) || !result.suggestions.every(isSuggestion)) {
          throw new Error("Invalid store suggestions.");
        }
        setSuggestions(result.suggestions);
      } catch (error) {
        const msg = getErrorMessage(error, "Could not analyze store.");
        if (msg.includes("429") || msg.toLowerCase().includes("quota")) {
          setAnalysisError("Gemini free-tier rate limit reached. Wait 60 seconds and click Refresh.");
        } else {
          setAnalysisError(msg);
        }
      } finally {
        setAnalyzing(false);
      }
    },
    [analyzing, requestAI]
  );

  useEffect(() => {
   

    let active = true;
    async function loadStore() {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) {
          router.push("/onboarding");
          return;
        }
        const { data, error } = await supabase
          .from("stores")
          .select("store_name, platform, store_url")
          .eq("user_id", user.id)
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          router.push("/onboarding");
          return;
        }
        if (active) {
          const connectedStore = { name: data.store_name, platform: data.platform, url: data.store_url };
          setStore(connectedStore);
          const { data: intData } = await supabase
            .from("store_integrations")
            .select("*")
            .eq("user_id", user.id)
            .eq("platform", "amazon")
            .maybeSingle();
          if (intData) {
            setIntegration(intData);
            integrationRef.current = intData;
          }
          if (!hasFetchedRef.current) {
            hasFetchedRef.current = true;
            void analyzeStore(connectedStore);
          }
        }
      } catch (error) {
        if (active) setStoreError(getErrorMessage(error, "Could not load store."));
      } finally {
        if (active) setLoadingStore(false);
      }
    }
    void loadStore();
    return () => { active = false; };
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
        if (store) void analyzeStore(store);
      } else {
        alert(result.error || "Could not parse Amazon report");
      }
    } finally {
      setSyncing(false);
    }
  };

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (!text || !store || sending) return;
    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setMessage("");
    setSending(true);
    setChatError(null);
    try {
      const result = await requestAI({
        mode: "chat",
        store,
        messages: nextMessages.slice(-10),
      });
      const reply = String(result?.reply || "No reply.");
      setMessages((current) => [...current, { role: "assistant", content: reply }]);
     if (voiceReplies && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const cleanSpeechText = reply.replace(/[*#_`]/g, "");
        const utterance = new SpeechSynthesisUtterance(cleanSpeechText);
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      }
    } catch (error) {
      setChatError(getErrorMessage(error, "Could not send message."));
    } finally {
      setSending(false);
    }
  }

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

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const w = window as WindowWithSpeech;
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceError("Voice input not supported.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) setMessage((prev) => `${prev}${prev ? " " : ""}${transcript}`);
    };
    recognition.onerror = (event) => setVoiceError(`Voice error: ${event.error}`);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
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
          <h1 className="mt-4 text-xl font-semibold text-white">Your store isn’t ready yet</h1>
          <p className="mt-2 text-sm text-zinc-400">{storeError ?? "Connect a store to continue."}</p>
          <Link href="/onboarding" className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950">
            Connect your store <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </main>
    );
  }

  const isLiveAmazon = !demoMode && Boolean(integration?.is_connected);
  const metricCards = [
    { label: "Gross sales", value: demoMode ? demoMetrics.revenue : isLiveAmazon ? `₹${Number(integration?.gross_sales || 0).toLocaleString()}` : "—", change: isLiveAmazon ? "Last 7 days" : "Upload CSV", icon: BarChart3 },
    { label: "Orders", value: demoMode ? demoMetrics.orders : isLiveAmazon ? String(integration?.orders_count ?? 0) : "—", change: isLiveAmazon ? "Last 7 days" : "Upload CSV", icon: ShoppingBag },
    { label: "Conversion rate", value: demoMode ? demoMetrics.conversion : isLiveAmazon && integration?.conversion_rate ? `${integration.conversion_rate}%` : "—", change: "From report", icon: TrendingUp },
    { label: "Marketing ROAS", value: demoMode ? demoMetrics.roas : isLiveAmazon && integration?.marketing_roas ? `${integration.marketing_roas}×` : "—", change: "From report", icon: ArrowUpRight },
  ];

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-300">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-zinc-800/80 bg-[#0C0C0E] px-5 py-6 lg:flex">
        <Link href="/" className="text-lg font-bold tracking-tight text-white">CoFounder.ai</Link>
        <div className="mt-8 rounded-xl border border-zinc-800 bg-[#111113] p-3 flex items-center gap-3">
          <ShoppingBag className="h-4 w-4 text-violet-300" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{store.name}</p>
            <p className="text-xs text-zinc-500">{store.platform}</p>
          </div>
          <ChevronDown className="h-4 w-4 text-zinc-500" />
        </div>
        <nav className="mt-8 space-y-1">
          <a href="#overview" className="flex items-center gap-3 rounded-lg bg-zinc-800/70 px-3 py-2.5 text-sm font-medium text-white"><LayoutDashboard className="h-4 w-4" /> Overview</a>
          <a href="#diagnostics" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-zinc-900 hover:text-white"><BarChart3 className="h-4 w-4" /> 6-in-1 Diagnostics</a>
          <a href="#suggestions" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-zinc-900 hover:text-white"><Sparkles className="h-4 w-4" /> AI suggestions</a>
          <a href="#assistant" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-zinc-900 hover:text-white"><Headphones className="h-4 w-4" /> Co-founder chat</a>
        </nav>
        <div className="mt-auto">
          <Link href="/onboarding" className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"><Settings2 className="h-3.5 w-3.5" /> Store settings</Link>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-zinc-800/80 bg-[#09090B]/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 sm:px-8">
            <p className="text-sm font-semibold text-white">AI Co-Founder Command Center</p>
            <Link href="/onboarding" className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-800 px-3 text-xs text-zinc-300 hover:bg-zinc-900"><Settings2 className="h-3.5 w-3.5" /> Store settings</Link>
          </div>
        </header>

        <main id="overview" className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 space-y-8">
          <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-white sm:text-3xl">Good to see you. Let’s grow {store.name}.</h1>
              <p className="mt-1 text-sm text-zinc-500">Upload Amazon CSV reports below to uncover profit leaks, ad waste, stockouts, and return defects.</p>
            </div>
            {!demoMode && (
              <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-300 transition">
                {syncing ? "Uploading..." : "Upload Sales Summary (.CSV)"}
                <input type="file" accept=".csv" onChange={handleReportUpload} disabled={syncing} className="hidden" />
              </label>
            )}
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metricCards.map(({ label, value, change, icon: Icon }) => (
              <article key={label} className="rounded-2xl border border-zinc-800 bg-[#111113] p-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-zinc-400">{label}</p>
                  <Icon className="h-4 w-4 text-zinc-400" />
                </div>
                <p className="mt-4 text-2xl font-semibold text-white">{value}</p>
                <p className="mt-2 flex items-center gap-1 text-xs text-zinc-500">
                  {demoMode ? <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                  {change}
                </p>
              </article>
            ))}
          </section>

          <div id="diagnostics">
            <AmazonDiagnosticsPanel
              onDiagnosticsUpdated={async () => {
                if (!store) return;
                const supabase = createSupabaseBrowserClient();
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                  const { data: intData } = await supabase
                    .from("store_integrations")
                    .select("*")
                    .eq("user_id", user.id)
                    .eq("platform", "amazon")
                    .maybeSingle();
                  if (intData) {
                    setIntegration(intData);
                    integrationRef.current = intData;
                  }
                }
                void analyzeStore(store);
              }}
            />
          </div>

          <section id="suggestions" className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
            <article className="rounded-2xl border border-zinc-800 bg-[#111113] p-6">
              <div className="flex items-center justify-between mb-4">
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
                  <RefreshCw className={`h-3.5 w-3.5 ${analyzing ? "animate-spin" : ""}`} />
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

              <div className="space-y-3">
                {suggestions.length === 0 ? (
                  <p className="py-6 text-xs text-zinc-500">
                    Upload an Amazon CSV report above to generate SKU-specific profit and ad recommendations.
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
                          <h3 className="text-sm font-medium text-white">{item.title}</h3>
                          <span className="rounded-full bg-violet-500/10 px-2.5 py-0.5 text-[11px] text-violet-300">
                            {item.impact}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-zinc-400">{item.detail}</p>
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
           <article
              id="assistant"
              className="flex flex-col rounded-2xl border border-zinc-800 bg-[#111113] p-6"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-sm font-semibold text-white">AI Co-Founder Chat</h2>
                  {isSpeaking && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-300">
                      <span className="h-1.5 w-1.5 animate-ping rounded-full bg-violet-400" />
                      Speaking...
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {isSpeaking && (
                    <button
                      type="button"
                      onClick={() => {
                        window.speechSynthesis?.cancel();
                        setIsSpeaking(false);
                      }}
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
                    >
                      Stop
                    </button>
                  )}

                  {speechAvailable && (
                    <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setVoiceReplies(false);
                          window.speechSynthesis?.cancel();
                          setIsSpeaking(false);
                        }}
                        className={`rounded-md px-2.5 py-1 font-medium transition ${
                          !voiceReplies
                            ? "bg-zinc-700 text-white"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        Text Only
                      </button>
                      <button
                        type="button"
                        onClick={() => setVoiceReplies(true)}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                          voiceReplies
                            ? "bg-violet-600 text-white"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        <Volume2 className="h-3 w-3" /> Voice + Text
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 h-72 space-y-3 overflow-y-auto pr-1">
                {messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-5 ${
                        msg.role === "user"
                          ? "bg-violet-600 text-white"
                          : "border border-zinc-800 bg-zinc-900 text-zinc-200"
                      }`}
                    >
                      {msg.content.replace(/\*\*/g, "")}
                    </div>
                  </div>
                ))}
                {sending && <p className="text-xs text-zinc-500">Thinking...</p>}
                <div ref={chatEndRef} />
              </div>

              {(chatError || voiceError) && (
                <p className="mt-2 text-xs text-rose-400">{chatError || voiceError}</p>
              )}

              <form onSubmit={sendMessage} className="mt-4 flex items-center gap-2">
                {voiceAvailable && (
                  <button
                    type="button"
                    onClick={toggleListening}
                    title={listening ? "Stop listening" : "Speak your question"}
                    className={`flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
                      listening
                        ? "animate-pulse border-rose-500 bg-rose-500/20 text-rose-300"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {listening ? (
                      <>
                        <MicOff className="h-4 w-4 text-rose-400" />
                        <span>Listening...</span>
                      </>
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>
                )}
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    listening
                      ? "Listening... speak now"
                      : "Ask about your SKUs, margins, ads..."
                  }
                  className="h-10 flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 text-xs text-white focus:border-violet-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !message.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-zinc-950 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </article>
          </section>
        </main>
      </div>
    </div>
  );
}
                