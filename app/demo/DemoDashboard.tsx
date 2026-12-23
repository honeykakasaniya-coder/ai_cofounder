"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import Papa from "papaparse";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CircleDollarSign,
  LayoutDashboard,
  Settings2,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import SalesProfitChart, {
  type DailyMetricPoint,
} from "@/components/SalesProfitChart";
import {
  mockDemoFeatures,
  type mockStoreData as MockStoreData,
} from "@/lib/mockStoreData";
import DemoDashboardFeatures, {
  type DemoActionModal,
} from "@/components/DemoDashboardFeatures";

type StoreData = typeof MockStoreData;
type Currency = "USD" | "INR";
type DateRange = "7D" | "30D" | "90D";
type Product = {
  sku: string;
  name: string;
  stock: number;
  price: number;
  cogs: number;
  shipping: number;
  unitsSold: number;
  leadTime: number;
};
type DemoModal =
  | DemoActionModal
  | "sku-profit"
  | "restock"
  | "returns"
  | "settings"
  | null;

const INR_PER_USD = 142500 / 18450;
const INITIAL_NET_PROFIT = 18450;
const INITIAL_GROSS_SALES = 86400;
const DEMO_END_TIMESTAMP = Date.UTC(2026, 11, 24);

const skuDefaults = [
  { unitsSold: 620, price: 34.99, cogs: 12.5, shipping: 1.65, leadTime: 12 },
  { unitsSold: 240, price: 59.99, cogs: 28, shipping: 2.4, leadTime: 18 },
  { unitsSold: 220, price: 74.99, cogs: 65, shipping: 4.1, leadTime: 24 },
  { unitsSold: 240, price: 49.99, cogs: 48.5, shipping: 3.25, leadTime: 16 },
  { unitsSold: 500, price: 39.99, cogs: 18, shipping: 1.3, leadTime: 10 },
];

function buildProducts(storeData: StoreData): Product[] {
  return storeData.products.map((product, index) => ({
    sku: product.sku,
    name: product.name,
    stock: product.stock,
    price: skuDefaults[index]?.price ?? product.unitPrice / INR_PER_USD,
    cogs: skuDefaults[index]?.cogs ?? product.unitCost / INR_PER_USD,
    shipping: skuDefaults[index]?.shipping ?? 2,
    unitsSold: skuDefaults[index]?.unitsSold ?? 40,
    leadTime: skuDefaults[index]?.leadTime ?? 14,
  }));
}

function toBaseCurrency(value: string, currency: Currency) {
  const amount = parseAmount(value);
  return amount === null ? null : currency === "INR" ? amount / INR_PER_USD : amount;
}

function formatCurrency(value: number, currency: Currency) {
  const converted = currency === "INR" ? value * INR_PER_USD : value;
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(converted);
}

function parseAmount(value: string) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

export default function DemoDashboard({ storeData }: { storeData: StoreData }) {
  const [currency, setCurrency] = useState<Currency>("USD");
  const [dateRange, setDateRange] = useState<DateRange>("30D");
  const [products, setProducts] = useState<Product[]>(() =>
    buildProducts(storeData),
  );
  const [initialSkuCost] = useState(() =>
    products.reduce(
      (total, product) =>
        total + (product.cogs + product.shipping) * product.unitsSold,
      0,
    ),
  );
  const [profitBoost, setProfitBoost] = useState(0);
  const [grossSalesBoost, setGrossSalesBoost] = useState(0);
  const [storeName, setStoreName] = useState(storeData.storeName);
  const [modal, setModal] = useState<DemoModal>(null);
  const [newSku, setNewSku] = useState("");
  const [newName, setNewName] = useState("");
  const [newCogs, setNewCogs] = useState("");
  const [newShipping, setNewShipping] = useState("");
  const [newLeadTime, setNewLeadTime] = useState("14");
  const [skuMessage, setSkuMessage] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [csvError, setCsvError] = useState("");
  const [quickImportFile, setQuickImportFile] = useState<File | null>(null);

  const currentSkuCost = products.reduce(
    (total, product) =>
      total + (product.cogs + product.shipping) * product.unitsSold,
    0,
  );
  const grossSales = INITIAL_GROSS_SALES + grossSalesBoost;
  const netProfit =
    INITIAL_NET_PROFIT + profitBoost - (currentSkuCost - initialSkuCost);
  const margin = (netProfit / grossSales) * 100;
  const chartData = useMemo<DailyMetricPoint[]>(() => {
    const days = Number.parseInt(dateRange, 10);
    const weights = Array.from({ length: days }, (_, index) => {
      const position = index + 90 - days;
      return 0.88 + ((Math.sin(position * 1.73) + 1) * 0.11) +
        ((Math.cos(position * 0.51) + 1) * 0.04);
    });
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    const totalGross = INITIAL_GROSS_SALES * (days / 30) + grossSalesBoost * (days / 30);
    const totalProfit = netProfit * (days / 30);
    return weights.map((weight, index) => {
      const date = new Date(
        DEMO_END_TIMESTAMP - (days - index - 1) * 24 * 60 * 60 * 1000,
      );
      return {
        date: date.toISOString().slice(0, 10),
        grossSales: (totalGross * weight) / totalWeight,
        netProfit: (totalProfit * weight) / totalWeight,
      };
    });
  }, [dateRange, grossSalesBoost, netProfit]);

  const costCards = [
    { label: "Gross sales", value: formatCurrency(grossSales, currency), icon: BarChart3, color: "text-sky-400" },
    { label: "Orders", value: "438", icon: ShoppingBag, color: "text-violet-300" },
    { label: "Ad spend", value: formatCurrency(10250, currency), icon: ArrowUpRight, color: "text-amber-400" },
    { label: "SKU COGS & shipping", value: formatCurrency(currentSkuCost, currency), icon: Wallet, color: "text-orange-400" },
    { label: "True net profit", value: formatCurrency(netProfit, currency), icon: CircleDollarSign, color: "text-emerald-400" },
    { label: "Net margin", value: `${margin.toFixed(1)}%`, icon: TrendingUp, color: "text-emerald-400" },
  ];

  const addOrUpdateSku = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const sku = newSku.trim().toUpperCase();
    const cogs = toBaseCurrency(newCogs, currency);
    const shipping = toBaseCurrency(newShipping, currency);
    const leadTime = Number(newLeadTime);
    if (!sku || cogs === null || shipping === null || !Number.isInteger(leadTime) || leadTime < 1) {
      setSkuMessage("Enter a SKU and valid, non-negative costs.");
      return;
    }

    const existing = products.find((product) => product.sku === sku);
    if (existing) {
      setProducts((current) =>
        current.map((product) =>
          product.sku === sku ? { ...product, cogs, shipping, leadTime } : product,
        ),
      );
      setSkuMessage(`${sku} costs updated. Profit and chart recalculated.`);
    } else {
      setProducts((current) => [
        ...current,
        {
          sku,
          name: newName.trim() || sku.replaceAll("-", " "),
          stock: 42,
          price: Math.max(cogs + shipping + 12, 24),
          cogs,
          shipping,
          unitsSold: 40,
          leadTime,
        },
      ]);
      setSkuMessage(`${sku} added to this demo. Profit and chart recalculated.`);
    }
    setNewSku("");
    setNewName("");
    setNewCogs("");
    setNewShipping("");
    setNewLeadTime("14");
  };

  const updateProduct = (sku: string, field: "cogs" | "shipping", value: string) => {
    const amount = toBaseCurrency(value, currency);
    if (amount === null) return;
    setProducts((current) =>
      current.map((product) =>
        product.sku === sku ? { ...product, [field]: amount } : product,
      ),
    );
    setSkuMessage(`${sku} updated. Profit and chart recalculated.`);
  };

  const applyHistoricalRows = (rows: Record<string, string>[]) => {
    const amountKeys = ["gross sales", "sales", "revenue", "amount", "total"];
    const first = rows[0];
    if (!first) {
      setCsvError("The CSV has no data rows. Choose a sales history CSV.");
      return;
    }
    const key = Object.keys(first).find((header) =>
      amountKeys.some((name) => header.toLowerCase().includes(name)),
    );
    if (!key) {
      setCsvError("Could not find a Sales, Revenue, Amount, or Total column.");
      return;
    }
    const importedTotal = rows.reduce((sum, row) => {
      const amount = Number(String(row[key] ?? "").replace(/[$,\s]/g, ""));
      return sum + (Number.isFinite(amount) && amount > 0 ? amount : 0);
    }, 0);
    if (importedTotal <= 0) {
      setCsvError("No positive sales values were found in that column.");
      return;
    }
    const total = currency === "INR" ? importedTotal / INR_PER_USD : importedTotal;
    setGrossSalesBoost((current) => current + total);
    setProfitBoost((current) => current + total * 0.21);
    setCsvError("");
    setImportMessage(
      `Imported ${rows.length} sales rows. Metrics increased by ${formatCurrency(total, currency)} sales and ${formatCurrency(total * 0.21, currency)} estimated profit.`,
    );
  };

  const importHistoricalFile = async (file: File | null) => {
    if (!file) {
      setCsvError("Choose a CSV file first.");
      return;
    }
    setCsvError("");
    try {
      const parsed = Papa.parse<Record<string, string>>(await file.text(), {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: false,
      });
      if (parsed.errors.length) {
        setCsvError(parsed.errors[0].message);
        return;
      }
      applyHistoricalRows(parsed.data);
    } catch (error) {
      setCsvError(error instanceof Error ? error.message : "Could not read the selected CSV.");
    }
  };

  const importSampleHistory = () => {
    applyHistoricalRows([
      { Date: "2026-01-03", "Gross Sales": "4250" },
      { Date: "2026-01-10", "Gross Sales": "5100" },
      { Date: "2026-01-17", "Gross Sales": "4725" },
    ]);
  };

  const openActionModal = (action: DemoActionModal) => {
    setImportMessage("");
    setCsvError("");
    setModal(action);
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-300">
      <div className="sticky top-0 z-40 border-b border-emerald-400/20 bg-[#101b17] px-4 py-2.5">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 lg:pl-64">
          <p className="text-xs font-medium text-emerald-100 sm:text-sm">
            <span className="mr-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Live Interactive Demo
            </span>
            Sample Store Data
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300"
          >
            Start 30-Day Free Trial <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <aside className="fixed inset-y-[46px] left-0 z-20 hidden w-64 flex-col border-r border-zinc-800/80 bg-[#0C0C0E] px-5 py-6 lg:flex">
        <Link href="/" className="text-lg font-bold tracking-tight text-white">
          CoFounder.ai
        </Link>
        <div className="mt-8 flex items-center gap-3 rounded-xl border border-zinc-800 bg-[#111113] p-3">
          <ShoppingBag className="h-4 w-4 shrink-0 text-violet-300" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-white">{storeName}</span>
            <span className="block text-xs text-zinc-500">Amazon · Sample store</span>
          </span>
        </div>
        <nav className="mt-8 space-y-1">
          <a href="#overview" className="flex items-center gap-3 rounded-lg bg-zinc-800/70 px-3 py-2.5 text-sm font-medium text-white">
            <LayoutDashboard className="h-4 w-4" /> Overview
          </a>
          <a href="#diagnostics" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-zinc-900 hover:text-white">
            <BarChart3 className="h-4 w-4" /> 6-in-1 Diagnostics
          </a>
          <a href="#suggestions" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-zinc-400 hover:bg-zinc-900 hover:text-white">
            <Sparkles className="h-4 w-4" /> AI suggestions
          </a>
        </nav>
        <div className="mt-auto">
          <button type="button" onClick={() => setModal("settings")} className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white">
            <Settings2 className="h-3.5 w-3.5" /> Store settings
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-[46px] z-30 border-b border-zinc-800/80 bg-[#09090B]/95 backdrop-blur-md">
          <div className="mx-auto flex min-h-16 max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-white">AI Co-Founder Command Center</p>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-emerald-200">DEMO STORE</span>
            </div>
            <div className="flex items-center gap-2">
              <div aria-label="Display currency" className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-1">
                {(["USD", "INR"] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={currency === code}
                    onClick={() => setCurrency(code)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${currency === code ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"}`}
                  >
                    {code === "USD" ? "USD $" : "INR ₹"}
                  </button>
                ))}
              </div>
              <Link href="/signup" className="hidden h-9 items-center rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20 sm:inline-flex">
                Start free trial
              </Link>
            </div>
          </div>
        </header>

        <main id="overview" className="mx-auto max-w-[1440px] space-y-8 px-5 py-8 sm:px-8">
          <section>
            <p className="text-sm font-medium text-emerald-400">{storeName}</p>
            <h1 className="mt-1 text-2xl font-semibold text-white sm:text-3xl">Good to see you. Let’s grow {storeName}.</h1>
            <p className="mt-1 text-sm text-zinc-500">Explore sample store performance. Every change stays in your browser and resets when you leave.</p>
          </section>

          <section aria-label="Store metrics for the last 30 days" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {costCards.map(({ label, value, icon: Icon, color }) => (
              <article key={label} className="rounded-2xl border border-zinc-800 bg-[#111113] p-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-zinc-400">{label}</p>
                  <Icon aria-hidden="true" className={`h-4 w-4 ${color}`} />
                </div>
                <p className="mt-4 text-2xl font-semibold text-white">{value}</p>
                <p className="mt-2 text-xs text-zinc-500">Last 30 days · demo data</p>
              </article>
            ))}
          </section>

          <section aria-labelledby="sku-cogs-title" className="rounded-2xl border border-zinc-800 bg-[#111113] p-5">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="sku-cogs-title" className="text-base font-semibold text-white">Quick SKU COGS Bar</h2>
                <p className="mt-1 text-xs text-zinc-500">Edit cost or shipping to recalculate true profit and trend data immediately.</p>
              </div>
              <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-300">Changes saved in demo memory</span>
            </div>
            <div className="space-y-3">
              {products.map((product) => {
                const totalCogs = (product.cogs + product.shipping) * product.unitsSold;
                const barWidth = Math.min(100, (totalCogs / Math.max(...products.map((item) => (item.cogs + item.shipping) * item.unitsSold))) * 100);
                const productMargin = ((product.price - product.cogs - product.shipping) / product.price) * 100;
                return (
                  <div key={product.sku} className="grid gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 sm:grid-cols-[minmax(120px,1fr)_1fr_1fr_auto] sm:items-center">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{product.name}</p>
                      <p className="mt-0.5 text-xs text-zinc-500">{product.sku} · {product.unitsSold} units · {product.stock} in stock</p>
                    </div>
                    <div className="min-w-0">
                      <div className="mb-1 flex justify-between text-[10px] text-zinc-500"><span>SKU COGS bar</span><span>{formatCurrency(totalCogs, currency)}</span></div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${barWidth}%` }} /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[10px] text-zinc-500">COGS ({currency === "USD" ? "$" : "₹"})
                        <input aria-label={`${product.sku} cost of goods`} type="number" min="0" step="0.01" value={currency === "INR" ? (product.cogs * INR_PER_USD).toFixed(0) : product.cogs} onChange={(event) => updateProduct(product.sku, "cogs", event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs text-white outline-none focus:border-emerald-500" />
                      </label>
                      <label className="text-[10px] text-zinc-500">Shipping ({currency === "USD" ? "$" : "₹"})
                        <input aria-label={`${product.sku} shipping cost`} type="number" min="0" step="0.01" value={currency === "INR" ? (product.shipping * INR_PER_USD).toFixed(0) : product.shipping} onChange={(event) => updateProduct(product.sku, "shipping", event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs text-white outline-none focus:border-emerald-500" />
                      </label>
                    </div>
                    <span className={`text-right text-xs font-semibold ${productMargin < 15 ? "text-rose-400" : "text-emerald-400"}`}>{productMargin.toFixed(0)}% margin</span>
                  </div>
                );
              })}
            </div>
            <form onSubmit={addOrUpdateSku} className="mt-4 grid gap-2 rounded-xl border border-dashed border-zinc-700 p-3 sm:grid-cols-6 sm:items-end">
              <label className="text-[10px] text-zinc-400">New SKU
                <input required value={newSku} onChange={(event) => setNewSku(event.target.value)} placeholder="e.g. NS-MUG-06" className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500" />
              </label>
              <label className="text-[10px] text-zinc-400">Product name
                <input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Optional" className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500" />
              </label>
              <label className="text-[10px] text-zinc-400">Cost of goods ({currency === "USD" ? "$" : "₹"})
                <input required type="number" min="0" step="0.01" value={newCogs} onChange={(event) => setNewCogs(event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500" />
              </label>
              <label className="text-[10px] text-zinc-400">Shipping cost ({currency === "USD" ? "$" : "₹"})
                <input required type="number" min="0" step="0.01" value={newShipping} onChange={(event) => setNewShipping(event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500" />
              </label>
              <label className="text-[10px] text-zinc-400">Lead time (days)
                <input required type="number" min="1" step="1" value={newLeadTime} onChange={(event) => setNewLeadTime(event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500" />
              </label>
              <button type="submit" className="h-9 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-500">Add SKU</button>
            </form>
            {skuMessage && <p role="status" className="mt-3 text-xs text-emerald-300">{skuMessage}</p>}
          </section>

          <SalesProfitChart data={chartData} range={dateRange} onRangeChange={setDateRange} currencyCode={currency} currencyMultiplier={currency === "INR" ? INR_PER_USD : 1} />

          <div id="diagnostics" className="scroll-mt-32">
            <DemoDashboardFeatures
              features={mockDemoFeatures}
              currency={currency}
              formatMoney={(value) => formatCurrency(value, currency)}
              products={products}
              netProfit={netProfit}
              onOpenModal={openActionModal}
              onBoostProfit={(amount) => setProfitBoost((current) => current + amount)}
              onOpenRestock={() => setModal("restock")}
              onOpenReturns={() => setModal("returns")}
              onOpenSkuProfit={() => setModal("sku-profit")}
            />
          </div>

          <section id="settings" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-[#111113] p-5">
            <div>
              <h2 className="text-sm font-semibold text-white">Store settings</h2>
              <p className="mt-1 text-xs text-zinc-500">Sample store preferences are local to this demo.</p>
            </div>
            <button type="button" onClick={() => setModal("settings")} className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-700 px-3 text-xs text-zinc-200 hover:bg-zinc-800">
              <Settings2 className="h-3.5 w-3.5" /> Edit settings
            </button>
          </section>
        </main>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.currentTarget === event.target) setModal(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="demo-modal-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-700 bg-[#111113] p-5 text-zinc-100 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-4">
              <div>
                <h2 id="demo-modal-title" className="text-base font-semibold text-white">
                  {modal === "upload-sku" ? "Upload SKU COGS & Lead Times" :
                    modal === "historical-sales" ? "Import Historical Sales" :
                    modal === "baseline" ? "Establish Baseline Store Metrics" :
                    modal === "data-sources" ? "Data Sources & CSV Import" :
                    modal === "settings" ? "Sample Store Settings" :
                    modal === "restock" ? "Restock & Lead-Time Planner" :
                    modal === "returns" ? "Returns & Listing Health" :
                    "SKU Profit & COGS Breakdown"}
                </h2>
                <p className="mt-1 text-xs text-zinc-400">Interactive simulation · No account, API, or database required</p>
              </div>
              <button type="button" onClick={() => setModal(null)} aria-label="Close dialog" className="rounded-lg px-2 py-1 text-zinc-400 hover:bg-zinc-800 hover:text-white">✕</button>
            </div>

            {modal === "sku-profit" && (
              <div className="mt-4 space-y-2">
                <p className="mb-3 text-xs text-zinc-400">Unit price less unit COGS and shipping, with estimated monthly unit volume.</p>
                {products.map((product) => (
                  <div key={product.sku} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs">
                    <div><p className="font-semibold text-white">{product.name}</p><p className="mt-1 text-zinc-500">{product.sku} · {product.unitsSold} monthly units</p></div>
                    <div className="text-right"><p className="font-medium text-zinc-200">{formatCurrency(product.price, currency)} price</p><p className="mt-1 text-zinc-400">{formatCurrency(product.cogs, currency)} COGS + {formatCurrency(product.shipping, currency)} ship · <span className={product.price - product.cogs - product.shipping < product.price * 0.15 ? "text-rose-400" : "text-emerald-400"}>{(((product.price - product.cogs - product.shipping) / product.price) * 100).toFixed(1)}% margin</span></p></div>
                  </div>
                ))}
                <p className="pt-2 text-right text-sm font-semibold text-emerald-300">Live estimated net profit: {formatCurrency(netProfit, currency)}</p>
              </div>
            )}

            {(modal === "upload-sku" || modal === "historical-sales" || modal === "data-sources") && (
              <div className="mt-5 space-y-4">
                {(modal === "upload-sku" || modal === "data-sources") && (
                  <form onSubmit={addOrUpdateSku} className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                    <h3 className="text-sm font-medium text-white">Upload or update one SKU</h3>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <input value={newSku} onChange={(event) => setNewSku(event.target.value)} placeholder="SKU" aria-label="SKU" className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white" />
                      <input type="number" min="0" step="0.01" value={newCogs} onChange={(event) => setNewCogs(event.target.value)} placeholder={`COGS (${currency})`} aria-label="Cost of goods" className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white" />
                      <input type="number" min="0" step="0.01" value={newShipping} onChange={(event) => setNewShipping(event.target.value)} placeholder={`Shipping (${currency})`} aria-label="Shipping cost" className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white" />
                      <input type="number" min="1" step="1" value={newLeadTime} onChange={(event) => setNewLeadTime(event.target.value)} placeholder="Lead time days" aria-label="Lead time days" className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white" />
                    </div>
                    <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">Save SKU to demo</button>
                  </form>
                )}
                {(modal === "historical-sales" || modal === "data-sources") && (
                  <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                    <div><h3 className="text-sm font-medium text-white">Import historical sales CSV</h3><p className="mt-1 text-xs text-zinc-500">CSV should include a Sales, Revenue, Amount, or Total column.</p></div>
                    <input type="file" accept=".csv,text/csv" onChange={(event) => setQuickImportFile(event.target.files?.[0] ?? null)} className="block w-full text-xs text-zinc-400 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-800 file:px-3 file:py-2 file:text-xs file:text-zinc-200" />
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => void importHistoricalFile(quickImportFile)} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">Import selected CSV</button>
                      <button type="button" onClick={importSampleHistory} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-800">Use sample CSV</button>
                    </div>
                    {csvError && <p role="alert" className="text-xs text-rose-300">{csvError}</p>}
                    {importMessage && <p role="status" className="text-xs text-emerald-300">{importMessage}</p>}
                  </div>
                )}
                {skuMessage && <p role="status" className="text-xs text-emerald-300">{skuMessage}</p>}
              </div>
            )}

            {modal === "baseline" && (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-4 text-sm leading-6 text-zinc-300">The simulated baseline uses the latest 30 days of sales, ad spend, marketplace fees, SKU COGS, and shipping to refresh the forecast.</div>
                <p className="text-xs text-zinc-400">Preview: +{formatCurrency(8400, currency)} modeled sales and +{formatCurrency(1764, currency)} estimated profit.</p>
                <button type="button" onClick={() => { setGrossSalesBoost((value) => value + 8400); setProfitBoost((value) => value + 1764); setImportMessage("Baseline metrics applied. Dashboard cards and trend chart updated."); }} className="rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white">Approve move</button>
                {importMessage && <p role="status" className="text-xs text-emerald-300">{importMessage}</p>}
              </div>
            )}

            {modal === "restock" && (
              <div className="mt-5 space-y-3">
                {products.filter((product) => product.stock < 100).map((product) => <div key={product.sku} className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs"><div><p className="font-semibold text-white">{product.sku} · {product.name}</p><p className="mt-1 text-zinc-500">{product.stock} units left · {product.leadTime} day supplier lead time</p></div><span className="rounded-full bg-amber-500/10 px-2 py-1 text-amber-300">Reorder soon</span></div>)}
                <p className="text-xs text-zinc-400">Planner estimate: prioritize two SKUs; suggested order quantity uses 30-day sample velocity.</p>
              </div>
            )}

            {modal === "returns" && (
              <div className="mt-5 space-y-3 text-xs">
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4"><p className="font-semibold text-white">Return reasons · last 30 days</p><p className="mt-3 text-zinc-400">“Size / fit not as expected” <span className="float-right text-zinc-200">38%</span></p><p className="mt-2 text-zinc-400">“Arrived damaged” <span className="float-right text-zinc-200">27%</span></p><p className="mt-2 text-zinc-400">“Not as described” <span className="float-right text-zinc-200">19%</span></p></div>
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4 text-amber-200">Listing check: 1 image-alt mismatch and 1 detail-page bullet flagged for review.</div>
              </div>
            )}

            {modal === "settings" && (
              <form className="mt-5 space-y-4" onSubmit={(event) => { event.preventDefault(); setModal(null); }}>
                <label className="block text-xs text-zinc-400">Sample store name<input value={storeName} onChange={(event) => setStoreName(event.target.value)} className="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-500" /></label>
                <p className="text-xs text-zinc-500">Currency display is controlled from the header. Preferences and edits reset when the demo ends.</p>
                <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">Save demo settings</button>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
