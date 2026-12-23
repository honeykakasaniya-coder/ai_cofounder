"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  CircleDollarSign,
  LoaderCircle,
  MessageCircle,
  Package,
  Send,
  ShoppingBag,
  Sparkles,
  Wallet,
} from "lucide-react";
import SalesProfitChart from "@/components/SalesProfitChart";
import type { MockDailyMetric } from "@/lib/mockStoreData";
import type { MockDemoFeatures } from "@/lib/mockStoreData";
import type { mockStoreData as MockStoreData } from "@/lib/mockStoreData";
import DemoDashboardFeatures from "@/components/DemoDashboardFeatures";

type StoreData = typeof MockStoreData;
type ChatMessage = { role: "user" | "assistant"; content: string };

const sampleQuestions = [
  "Which product is losing money?",
  "How do I improve my profit margin?",
  "Which products need restocking?",
];

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function sumMetrics(metrics: MockDailyMetric[], key: keyof MockDailyMetric) {
  return metrics.reduce((total, metric) => total + Number(metric[key]), 0);
}

export default function DemoDashboard({
  storeData,
  demoFeatures,
}: {
  storeData: StoreData;
  demoFeatures: MockDemoFeatures;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: `Hi! I’ve reviewed the sample data for ${storeData.storeName}. Ask me about profit, products, or inventory.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const totals = useMemo(
    () => ({
      grossSales: sumMetrics(storeData.dailyMetrics, "grossSales"),
      adSpend: sumMetrics(storeData.dailyMetrics, "adSpend"),
      amazonFees: sumMetrics(storeData.dailyMetrics, "amazonFees"),
      shopifyFees: sumMetrics(storeData.dailyMetrics, "shopifyFees"),
      cogs: sumMetrics(storeData.dailyMetrics, "cogs"),
      netProfit: sumMetrics(storeData.dailyMetrics, "netProfit"),
    }),
    [storeData.dailyMetrics],
  );
  const margin = (totals.netProfit / totals.grossSales) * 100;
  const chartData = storeData.dailyMetrics.slice(-7).map((metric) => ({
    ...metric,
    date: new Date(`${metric.date}T12:00:00`).toLocaleDateString("en-IN", {
      weekday: "short",
    }),
  }));

  const sendMessage = async (question: string) => {
    const content = question.trim();
    if (!content || isLoading) return;

    const nextMessages = [...messages, { role: "user" as const, content }];
    setMessages(nextMessages);
    setInput("");
    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/cofounder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "chat",
          demo: true,
          messages: nextMessages.slice(-10),
        }),
      });
      const data: unknown = await response.json();
      if (!response.ok || !data || typeof data !== "object" || !("reply" in data)) {
        const message =
          data && typeof data === "object" && "error" in data &&
          typeof data.error === "string"
            ? data.error
            : "The AI Co-Founder could not respond. Please try again.";
        throw new Error(message);
      }

      setMessages((current) => [
        ...current,
        { role: "assistant", content: String(data.reply) },
      ]);
      requestAnimationFrame(() =>
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }),
      );
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "The AI Co-Founder could not respond. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const submitQuestion = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(input);
  };

  const metricCards = [
    {
      label: "Gross Sales",
      value: money.format(totals.grossSales),
      icon: CircleDollarSign,
      color: "text-sky-400",
    },
    {
      label: "Ad Spend",
      value: money.format(totals.adSpend),
      icon: ArrowUpRight,
      color: "text-amber-400",
    },
    {
      label: "Amazon Fees",
      value: money.format(totals.amazonFees),
      icon: Wallet,
      color: "text-violet-400",
    },
    {
      label: "Shopify Fees",
      value: money.format(totals.shopifyFees),
      icon: Wallet,
      color: "text-violet-400",
    },
    {
      label: "Cost of Goods",
      value: money.format(totals.cogs),
      icon: ShoppingBag,
      color: "text-orange-400",
    },
    {
      label: "Net Profit",
      value: money.format(totals.netProfit),
      icon: CircleDollarSign,
      color: "text-emerald-400",
    },
    {
      label: "Profit Margin",
      value: `${margin.toFixed(1)}%`,
      icon: Sparkles,
      color: "text-emerald-400",
    },
  ];

  return (
    <main className="min-h-screen bg-[#09090B] text-zinc-100">
      <div className="border-b border-emerald-400/20 bg-emerald-400/[0.08] px-4 py-3">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-emerald-100">
            <span className="font-semibold">Demo Mode:</span> Viewing Sample
            Store Data — Connect Your Real Store to Sync Live Metrics
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300"
          >
            Connect your store
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:py-10">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-emerald-400">
              {storeData.storeName}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Store overview
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Performance for the last 30 days · Sample data
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Demo store
          </div>
        </header>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6">
            <section
              aria-label="Store metrics for the last 30 days"
              className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3"
            >
              {metricCards.map(({ label, value, icon: Icon, color }) => (
                <article
                  key={label}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm text-zinc-400">{label}</h2>
                    <Icon aria-hidden="true" className={`h-4 w-4 ${color}`} />
                  </div>
                  <p className="mt-4 text-2xl font-semibold tracking-tight text-white">
                    {value}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">Last 30 days</p>
                </article>
              ))}
            </section>

            <SalesProfitChart
              data={chartData}
              range="7D"
              onRangeChange={() => undefined}
              showRangeControls={false}
            />

            <DemoDashboardFeatures features={demoFeatures} />

            <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/60">
              <div className="flex items-center gap-2 border-b border-zinc-800 px-5 py-4">
                <Package aria-hidden="true" className="h-4 w-4 text-zinc-400" />
                <h2 className="text-sm font-semibold text-white">
                  Product inventory &amp; margins
                </h2>
              </div>
              <div className="divide-y divide-zinc-800">
                {storeData.products.map((product) => (
                  <div
                    key={product.sku}
                    className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-200">
                        {product.name}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {product.sku} · {product.stock} in stock
                      </p>
                    </div>
                    <span
                      className={`text-sm font-medium ${
                        product.stock < 25 ? "text-amber-400" : "text-zinc-300"
                      }`}
                    >
                      {product.stock} units
                    </span>
                    <span
                      className={`w-14 text-right text-sm font-semibold ${
                        product.profitMargin < 0
                          ? "text-rose-400"
                          : "text-emerald-400"
                      }`}
                    >
                      {(product.profitMargin * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="flex h-[620px] flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70 xl:sticky xl:top-6">
            <div className="flex items-center gap-3 border-b border-zinc-800 px-5 py-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-400">
                <Bot aria-hidden="true" className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  AI Co-Founder
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Ask about this sample store
                </p>
              </div>
              <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400" />
            </div>

            <div
              aria-live="polite"
              className="flex-1 space-y-4 overflow-y-auto p-4"
            >
              {messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`flex gap-2.5 ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {message.role === "assistant" && (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-400/10 text-emerald-400">
                      <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                    </div>
                  )}
                  <p
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                      message.role === "user"
                        ? "rounded-br-md bg-emerald-500 text-white"
                        : "rounded-bl-md border border-zinc-800 bg-zinc-950/70 text-zinc-200"
                    }`}
                  >
                    {message.content}
                  </p>
                </div>
              ))}
              {isLoading && (
                <div className="flex items-center gap-2 pl-9 text-sm text-zinc-400">
                  <LoaderCircle
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                  />
                  Thinking about your store...
                </div>
              )}
              {error && (
                <p role="alert" className="pl-9 text-sm text-rose-400">
                  {error}
                </p>
              )}
              <div ref={messagesEndRef} />
            </div>

            {messages.length === 1 && (
              <div className="space-y-2 px-4 pb-3">
                <p className="text-xs font-medium text-zinc-500">
                  Try asking
                </p>
                {sampleQuestions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void sendMessage(question)}
                    className="flex w-full items-center gap-2 rounded-xl border border-zinc-800 px-3 py-2.5 text-left text-xs text-zinc-300 transition hover:border-emerald-400/40 hover:bg-emerald-400/[0.06] disabled:opacity-50"
                  >
                    <MessageCircle
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                    />
                    {question}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={submitQuestion}
              className="flex items-center gap-2 border-t border-zinc-800 p-3"
            >
              <label className="sr-only" htmlFor="demo-chat-input">
                Ask your AI Co-Founder
              </label>
              <input
                id="demo-chat-input"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask about your store..."
                maxLength={1000}
                className="h-11 min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-emerald-400/60"
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                aria-label="Send message"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400 text-zinc-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send aria-hidden="true" className="h-4 w-4" />
              </button>
            </form>
          </aside>
        </div>
      </div>
    </main>
  );
}
