"use client";

import { useState, type FormEvent } from "react";
import {
  BellRing,
  CheckCircle2,
  Eye,
  Hash,
  Mail,
  Plus,
  ArrowUpRight,
  ShieldAlert,
  TrendingDown,
} from "lucide-react";
import type { MockDemoFeatures } from "@/lib/mockStoreData";
import { formatLandingCurrency } from "@/lib/currency";

export type DemoActionModal =
  | "upload-sku"
  | "historical-sales"
  | "baseline"
  | "data-sources";

type DemoProduct = {
  sku: string;
  name: string;
  cogs: number;
  shipping: number;
  price: number;
  stock: number;
};

type Props = {
  features: MockDemoFeatures;
  currency?: "USD" | "INR";
  formatMoney?: (amount: number) => string;
  products?: DemoProduct[];
  netProfit?: number;
  hideDiagnostics?: boolean;
  showSampleDataLabel?: boolean;
  onOpenModal?: (modal: DemoActionModal) => void;
  onBoostProfit?: (amount: number) => void;
  onOpenRestock?: () => void;
  onOpenReturns?: () => void;
  onOpenSkuProfit?: () => void;
};

type Rival = {
  sku: string;
  product: string;
  ownAsin: string;
  rivalAsin: string;
  ownPrice: number;
  rivalPrice: number;
  status: string;
};

const usdToInr = 142500 / 18450;
const wastedTerms = [
  { term: "cheap insulated bottle", campaign: "Bamboo Bottle - Exact", clicks: 26, spend: 126 },
  { term: "water bottle replacement lid", campaign: "Bottle Accessories", clicks: 18, spend: 98 },
  { term: "office bottle bulk pack", campaign: "Northstar Brand - Broad", clicks: 14, spend: 84 },
  { term: "glass bottle sleeve", campaign: "Bamboo Bottle - Phrase", clicks: 11, spend: 68 },
  { term: "travel mug straw", campaign: "Drinkware Prospecting", clicks: 9, spend: 44 },
];

export default function DemoDashboardFeatures({
  features,
  currency = "INR",
  formatMoney,
  products = [],
  netProfit = 18450,
  hideDiagnostics = false,
  showSampleDataLabel = false,
  onOpenModal,
  onBoostProfit,
  onOpenRestock,
  onOpenReturns,
  onOpenSkuProfit,
}: Props) {
  const [detail, setDetail] = useState<"sku" | "terms" | "restock" | "returns" | null>(null);
  const [negativeApplied, setNegativeApplied] = useState(false);
  const [digest, setDigest] = useState({ email: true, slack: true });
  const [rivals, setRivals] = useState<Rival[]>(() =>
    features.rivals.map((rival, index) => ({
      ...rival,
      ownPrice: index === 0 ? 34.99 : 59.99,
      rivalPrice: index === 0 ? 32.99 : 62.99,
    })),
  );
  const [rivalModal, setRivalModal] = useState(false);
  const [rivalName, setRivalName] = useState("");
  const [rivalPrice, setRivalPrice] = useState("");
  const [notice, setNotice] = useState("");

  const money =
    formatMoney ?? ((amount: number) => formatLandingCurrency(amount, currency));
  const wastedAmount = negativeApplied ? 0 : 420;
  const notify = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3200);
  };
  const openAction = (action: DemoActionModal, fallback: string) => {
    if (onOpenModal) onOpenModal(action);
    else notify(fallback);
  };
  const showSkuDetails = () => {
    if (onOpenSkuProfit) onOpenSkuProfit();
    else setDetail("sku");
  };
  const showRestock = () => {
    if (onOpenRestock) onOpenRestock();
    else setDetail("restock");
  };
  const showReturns = () => {
    if (onOpenReturns) onOpenReturns();
    else setDetail("returns");
  };

  const applyNegativeKeywords = () => {
    if (negativeApplied) {
      notify("Negative keyword simulation is already applied in this demo.");
      return;
    }
    setNegativeApplied(true);
    onBoostProfit?.(420);
    notify(`Simulation applied: ${money(420)} in wasted spend is now protected.`);
  };

  const addRival = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const enteredPrice = Number(rivalPrice);
    if (!rivalName.trim() || !Number.isFinite(enteredPrice) || enteredPrice <= 0) return;
    const price = currency === "INR" ? enteredPrice / usdToInr : enteredPrice;
    setRivals((current) => [
      ...current,
      {
        sku: "NS-CUSTOM",
        product: rivalName.trim(),
        ownAsin: "B0NSTAR003",
        rivalAsin: `RIVAL${String(current.length + 1).padStart(3, "0")}`,
        ownPrice: price * 1.04,
        rivalPrice: price,
        status: "Rival price drop detected",
      },
    ]);
    setRivalName("");
    setRivalPrice("");
    setRivalModal(false);
    notify("Custom rival is now tracked in this demo.");
  };

  const suggestions = [
    {
      title: "Upload SKU COGS and Lead Times",
      detail: "Add unit costs and replenishment lead times to unlock accurate net profit and stockout calculations.",
      impact: "High impact",
      button: "Upload SKU COGS",
      action: () => openAction("upload-sku", "Open the live demo to add SKU COGS and lead times."),
    },
    {
      title: "Import Historical Sales CSV",
      detail: "Load prior sales history to enrich the 30-day and 90-day sales and profit trend.",
      impact: "Metrics boost",
      button: "Import Historical Sales",
      action: () => openAction("historical-sales", "Open the live demo to import historical sales CSV data."),
    },
    {
      title: "Recover Unclaimed FBA Reimbursements",
      detail:
        "Audit damaged warehouse units and unreturned refunds from the last 90 days to claim owed Amazon payouts.",
      impact: "Cash recovery",
      button: "Run FBA Audit",
      action: () =>
        openAction(
          "data-sources",
          "FBA reimbursement audit simulated locally. Open the live demo to review the 90-day audit.",
        ),
    },
    {
      title: "Establish Baseline Store Metrics",
      detail: "Approve a sample baseline refresh to see modeled sales and profit lift across the dashboard.",
      impact: `+${money(1764)} profit`,
      button: "Approve move",
      action: () => openAction("baseline", "Baseline metrics are ready to approve in the live demo."),
    },
  ];

  const diagnosticCards = [
    {
      title: "1. True Net Profit & Bleeder SKUs",
      badge: "Transactions",
      value: money(netProfit),
      detail: "net profit after Amazon fees & COGS",
      note: "2 SKU(s) under 15% net margin",
      tone: "emerald",
      button: "Inspect SKU profit & COGS breakdown",
      action: showSkuDetails,
    },
    {
      title: "2. Ad Spend Leak & Negative Keywords",
      badge: "Ads report",
      value: money(wastedAmount),
      detail: "wasted ad spend detected",
      note: negativeApplied ? "5 search terms simulated as blocked" : "Across 5 high-spend search terms with 0 orders",
      tone: "rose",
      button: "View all wasted search terms",
      action: () => setDetail("terms"),
    },
    {
      title: "3. Stockout & Overstock Cash Radar",
      badge: "FBA inventory",
      value: "3 SKUs",
      detail: "at risk of stockout within 9 days",
      note: `${money(8400)} tied in slow-moving stock`,
      tone: "amber",
      button: "Open restock & lead-time planner",
      action: showRestock,
    },
    {
      title: "4. Returns & Listing Health Shield",
      badge: "Returns & listings",
      value: "2.4%",
      detail: "return rate",
      note: "1 listing suppression warning · 3 return reasons",
      tone: "violet",
      button: "Inspect return reasons & listing defects",
      action: showReturns,
    },
    {
      title: "5. FBA Fee & Refund Overcharge Audit",
      badge: "FBA reimbursements",
      value: money(680),
      detail: "estimated recoverable payout",
      note: "Checks fee tiers and uncredited customer returns",
      tone: "emerald",
      button: "Review FBA audit",
      action: () =>
        openAction(
          "data-sources",
          "FBA fee and refund audit simulated locally in this preview.",
        ),
    },
    {
      title: "6. Buy Box & Pricing Margin Guard",
      badge: "Pricing radar",
      value: "2 price risks",
      detail: "competitor drops to review",
      note: "Flags margin erosion before Buy Box ownership is at risk",
      tone: "amber",
      button: "Review pricing radar",
      action: () => setRivalModal(true),
    },
  ] as const;

  const tones = {
    emerald: { badge: "bg-blue-950/5 text-[#1E3A8A] dark:bg-blue-500/10 dark:text-blue-300", text: "text-[#1E3A8A] dark:text-blue-300" },
    rose: { badge: "bg-rose-500/10 text-rose-300", text: "text-rose-400" },
    amber: { badge: "bg-amber-500/10 text-amber-300", text: "text-amber-300" },
    violet: { badge: "bg-violet-500/10 text-violet-300", text: "text-violet-300" },
  };

  return (
    <section className="space-y-8" aria-label="Demo dashboard features">
      {!hideDiagnostics && <section aria-labelledby="demo-diagnostics-heading">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="demo-diagnostics-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">6-in-1 Amazon Profit &amp; Risk Diagnostics</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Profit, ad spend, inventory, returns, listing health, FBA fees, and pricing signals.</p>
          </div>
          <div className="flex items-center gap-2">
            {showSampleDataLabel && (
              <span className="rounded-full border border-amber-500/20 bg-amber-500/[0.07] px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                Sample Data
              </span>
            )}
            <button type="button" onClick={() => openAction("data-sources", "Data source imports are simulated locally in the live demo.")} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:border-blue-900/30 hover:text-[#1E3A8A] dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-300 dark:hover:text-blue-300">
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" /> Data Sources &amp; CSV Import
            </button>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {diagnosticCards.map((card) => {
            const tone = tones[card.tone];
            return (
              <article key={card.title} className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{card.title}</h3>
                  <span className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium ${tone.badge}`}>{card.badge}</span>
                </div>
                <p className={`mt-4 text-2xl font-bold ${card.title.startsWith("1.") ? "text-emerald-600 dark:text-emerald-400" : tone.text}`}>{card.value}<span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">{card.detail}</span></p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{card.note}</p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-white/[0.08]">
                  <button type="button" onClick={card.action} className="rounded-lg bg-[#1E3A8A] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#172554] dark:bg-blue-600 dark:hover:bg-blue-500">{card.button}</button>
                  {card.title.startsWith("2.") && <button type="button" onClick={applyNegativeKeywords} disabled={negativeApplied} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-[#242832] disabled:text-emerald-700 dark:disabled:text-emerald-300">{negativeApplied ? "Applied in demo" : "Apply Negative Keywords"}</button>}
                </div>
              </article>
            );
          })}
        </div>
      </section>}

      <section id="suggestions" aria-labelledby="demo-suggestions-heading" className="scroll-mt-32 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24] sm:p-6">
        <div className="mb-4">
          <h2 id="demo-suggestions-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">AI Actionable Suggestions</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Four suggested next steps with interactive, client-side simulations.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {suggestions.map((suggestion) => (
            <article key={suggestion.title} className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.08] dark:bg-[#161920]">
              <div className="flex items-start justify-between gap-2"><h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">{suggestion.title}</h3><span className="shrink-0 rounded-full bg-blue-950/5 px-2.5 py-0.5 text-[11px] text-[#1E3A8A] dark:bg-blue-500/10 dark:text-blue-300">{suggestion.impact}</span></div>
              <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{suggestion.detail}</p>
              <button type="button" onClick={suggestion.action} className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 text-xs font-semibold text-white transition hover:bg-[#172554] dark:bg-blue-600 dark:hover:bg-blue-500">{suggestion.button}</button>
            </article>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="demo-digest-heading" className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-blue-950/5 p-2 text-[#1E3A8A] dark:bg-blue-500/10 dark:text-blue-300"><BellRing aria-hidden="true" className="h-4 w-4" /></div>
              <div><h2 id="demo-digest-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">Automated 8:00 AM Profit Digest</h2><p className="text-xs text-slate-500 dark:text-slate-400">Daily net profit, Buy Box alerts &amp; protected ad spend</p></div>
            </div>
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${digest.email ? "border-blue-900/15 bg-blue-950/5 text-[#1E3A8A] dark:border-blue-400/20 dark:bg-blue-500/10 dark:text-blue-300" : "border-slate-200 bg-slate-100 text-slate-500 dark:border-white/[0.08] dark:bg-[#242832] dark:text-slate-400"}`}>{digest.email ? "8:00 AM Active" : "Digest Paused"}</span>
          </div>
          <div className="mt-4 space-y-2.5">
            {[
              { key: "email" as const, label: "Auto Email Digest", description: "Daily profit & risk summary", icon: Mail, color: "text-sky-400" },
              { key: "slack" as const, label: "Slack Channel Alerts", description: "#northstar-profit · stockout and Buy Box alerts", icon: Hash, color: "text-indigo-400" },
            ].map(({ key, label, description, icon: Icon, color }) => (
              <div key={key} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-white/[0.08] dark:bg-[#161920]">
                <div className="flex min-w-0 items-center gap-2.5"><Icon aria-hidden="true" className={`h-4 w-4 shrink-0 ${color}`} /><div><p className="text-xs font-medium text-slate-900 dark:text-slate-100">{label}</p><p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{description}</p></div></div>
                <button type="button" role="switch" aria-label={label} aria-checked={digest[key]} onClick={() => setDigest((current) => ({ ...current, [key]: !current[key] }))} className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${digest[key] ? "bg-[#1E3A8A] dark:bg-blue-600" : "bg-slate-300 dark:bg-slate-700"}`}><span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${digest[key] ? "translate-x-4" : "translate-x-0.5"}`} /></button>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="demo-radar-heading" className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5"><div className="rounded-lg bg-blue-950/5 p-2 text-[#1E3A8A] dark:bg-blue-500/10 dark:text-blue-300"><Eye aria-hidden="true" className="h-4 w-4" /></div><div><h2 id="demo-radar-heading" className="text-sm font-semibold text-slate-900 dark:text-slate-100">Competitor Price &amp; Buy Box Radar</h2><p className="text-xs text-slate-500 dark:text-slate-400">{rivals.length} tracked rivals · pricing and Buy Box signals</p></div></div>
            <button type="button" onClick={() => setRivalModal(true)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-[#242832]"><Plus aria-hidden="true" className="h-3.5 w-3.5" /> Track Custom Rival</button>
          </div>
          <div className="mt-4 space-y-2">
            {rivals.map((rival) => {
              const undercuts = rival.rivalPrice < rival.ownPrice;
              return <article key={rival.rivalAsin} className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-white/[0.08] dark:bg-[#161920]">
                <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">{rival.product}</p><p className="mt-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">Your {rival.ownAsin} · Rival {rival.rivalAsin}</p></div>{undercuts ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-700 dark:text-amber-300"><TrendingDown aria-hidden="true" className="h-3 w-3" /> Price alert</span> : <span className="rounded-full bg-blue-950/5 px-2 py-0.5 text-[10px] text-[#1E3A8A] dark:bg-blue-500/10 dark:text-blue-300"><CheckCircle2 aria-hidden="true" className="mr-1 inline h-3 w-3" /> Buy Box held</span>}</div>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{rival.sku} · You {money(rival.ownPrice)} vs rival {money(rival.rivalPrice)} · {undercuts ? "Rival price dropped recently" : rival.status}</p>
              </article>;
            })}
          </div>
        </section>
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.currentTarget === event.target) setDetail(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="feature-detail-title" className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-5 text-slate-900 shadow-2xl dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-white/[0.08]"><h2 id="feature-detail-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100">{detail === "sku" ? "SKU Profit & COGS Breakdown" : detail === "terms" ? "Wasted Search Terms" : detail === "restock" ? "Restock & Lead-Time Planner" : "Returns & Listing Defects"}</h2><button type="button" onClick={() => setDetail(null)} aria-label="Close dialog" className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#242832]">✕</button></div>
            {detail === "sku" && <div className="mt-3 space-y-2">{products.map((product) => <div key={product.sku} className="flex justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/[0.08] dark:bg-[#161920]"><div><p className="font-semibold text-slate-900 dark:text-slate-100">{product.sku} · {product.name}</p><p className="mt-1 text-slate-500 dark:text-slate-400">COGS {money(product.cogs)} + ship {money(product.shipping)}</p></div><p className="text-right text-slate-700 dark:text-slate-300">{(((product.price - product.cogs - product.shipping) / product.price) * 100).toFixed(1)}%<br /><span className="text-slate-400 dark:text-slate-500">net margin</span></p></div>)}</div>}
            {detail === "terms" && <div className="mt-3 space-y-2">{wastedTerms.map((term) => <div key={term.term} className="flex justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/[0.08] dark:bg-[#161920]"><div><p className="font-medium text-slate-800 dark:text-slate-100">&ldquo;{term.term}&rdquo;</p><p className="mt-1 text-slate-500 dark:text-slate-400">{term.campaign} · {term.clicks} clicks · 0 orders</p></div><span className="font-semibold text-rose-600 dark:text-rose-400">{money(negativeApplied ? 0 : term.spend)}</span></div>)}<button type="button" onClick={applyNegativeKeywords} disabled={negativeApplied} className="mt-2 rounded-lg bg-[#1E3A8A] px-3 py-2 text-xs font-semibold text-white dark:bg-blue-600">{negativeApplied ? "Negative keywords applied" : "Apply Negative Keywords"}</button></div>}
            {detail === "restock" && <div className="mt-3 space-y-2">{products.filter((product) => product.stock < 100).map((product) => <div key={product.sku} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/[0.08] dark:bg-[#161920]"><p className="font-semibold text-slate-900 dark:text-slate-100">{product.sku} · {product.name}</p><p className="mt-1 text-slate-500 dark:text-slate-400">{product.stock} units in stock · {features.rivals.length + 7} days cover · {product.stock < 25 ? "Restock now" : "Order within 7 days"}</p></div>)}</div>}
            {detail === "returns" && <div className="mt-3 space-y-2 text-xs"><p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-600 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-300">“Size / fit not as expected” · 38% of returns</p><p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-600 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-300">“Arrived damaged” · 27% of returns</p><p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-600 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-300">“Not as described” · 19% of returns</p><p className="rounded-lg border border-amber-500/20 bg-amber-500/[0.06] p-3 text-amber-800 dark:text-amber-200">Listing health: 1 image-alt mismatch and 1 detail-page bullet flagged.</p></div>}
          </section>
        </div>
      )}

      {rivalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.currentTarget === event.target) setRivalModal(false); }}>
          <form onSubmit={addRival} role="dialog" aria-modal="true" aria-labelledby="rival-modal-title" className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-5 text-slate-900 shadow-2xl dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-white/[0.08]"><h2 id="rival-modal-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100">Track Custom Rival</h2><button type="button" onClick={() => setRivalModal(false)} aria-label="Close dialog" className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#242832]">✕</button></div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Add a sample rival and current offer price. A sample Buy Box/price alert appears instantly.</p>
            <label className="mt-4 block text-xs text-slate-500 dark:text-slate-400">Competitor product or ASIN<input required value={rivalName} onChange={(event) => setRivalName(event.target.value)} placeholder="e.g. Rival insulated bottle" className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100" /></label>
            <label className="mt-3 block text-xs text-slate-500 dark:text-slate-400">Rival price ({currency})<input required type="number" min="0.01" step="0.01" value={rivalPrice} onChange={(event) => setRivalPrice(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100" /></label>
            <button type="submit" className="mt-4 w-full rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white dark:bg-blue-600">Add rival to radar</button>
          </form>
        </div>
      )}

      {notice && <div role="status" aria-live="polite" className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700 shadow-xl dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-200"><ShieldAlert aria-hidden="true" className="mr-2 inline h-4 w-4 text-[#1E3A8A] dark:text-blue-300" />{notice}</div>}
    </section>
  );
}
