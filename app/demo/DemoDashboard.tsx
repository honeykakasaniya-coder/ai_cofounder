"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import Papa from "papaparse";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CircleDollarSign,
  Moon,
  Settings2,
  ShoppingBag,
  Sun,
  TrendingUp,
  Wallet,
} from "lucide-react";
import AmazonDiagnosticsPanel from "@/components/AmazonDiagnosticsPanel";
import BrandLogo from "@/components/BrandLogo";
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
  const [isCogsOpen, setIsCogsOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [negativeKeywordsApplied, setNegativeKeywordsApplied] = useState(false);

  useEffect(() => {
    const darkMode = localStorage.getItem("margin-os-theme") === "dark";
    document.documentElement.classList.toggle("dark", darkMode);
    if (darkMode) {
      window.setTimeout(() => setIsDarkMode(true), 0);
    }
  }, []);

  const toggleTheme = () => {
    const nextDarkMode = !isDarkMode;
    setIsDarkMode(nextDarkMode);
    document.documentElement.classList.toggle("dark", nextDarkMode);
    localStorage.setItem("margin-os-theme", nextDarkMode ? "dark" : "light");
  };

  const applyDemoNegativeKeywords = async () => {
    if (negativeKeywordsApplied) return false;
    setNegativeKeywordsApplied(true);
    setProfitBoost((current) => current + 420);
    return true;
  };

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
    { label: "Gross sales", value: formatCurrency(grossSales, currency), icon: BarChart3 },
    { label: "Orders", value: "438", icon: ShoppingBag },
    { label: "Ad spend", value: formatCurrency(10250, currency), icon: ArrowUpRight },
    { label: "SKU COGS & shipping", value: formatCurrency(currentSkuCost, currency), icon: Wallet },
    { label: "True net profit", value: formatCurrency(netProfit, currency), icon: CircleDollarSign },
    { label: "Net margin", value: `${margin.toFixed(1)}%`, icon: TrendingUp },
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
    <div className="min-h-screen bg-[#F1F5F9] text-slate-700 dark:bg-[#121418] dark:text-slate-300">
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#161920]/90">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/" className="shrink-0"><BrandLogo className="text-base" /></Link>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">/</span>
            <span className="hidden max-w-48 truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 sm:inline">{storeName}</span>
            <span className="hidden rounded-full border border-blue-900/15 bg-blue-950/5 px-2.5 py-1 text-[10px] font-medium text-[#1E3A8A] dark:border-blue-400/20 dark:bg-blue-500/10 dark:text-blue-300 sm:inline-flex">Interactive Demo</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div aria-label="Display currency" className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-white/[0.08] dark:bg-[#1A1D24]">
              {(["USD", "INR"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={currency === code}
                  onClick={() => setCurrency(code)}
                  className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition sm:px-2.5 sm:text-xs ${currency === code ? "bg-white text-slate-900 shadow-sm dark:bg-[#242832] dark:text-slate-100" : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"}`}
                >
                  {code === "USD" ? "USD $" : "INR ₹"}
                </button>
              ))}
            </div>
            <button type="button" aria-expanded={isCogsOpen} aria-controls="quick-sku-cogs" onClick={() => setIsCogsOpen((open) => !open)} className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832] sm:px-3 sm:text-xs">
              <span className="sm:hidden">COGS</span><span className="hidden sm:inline">Quick SKU COGS</span>
            </button>
            <Link href="/signup" className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#1E3A8A] px-3 text-xs font-semibold text-white transition hover:bg-[#172554] dark:bg-blue-600 dark:hover:bg-blue-500 sm:px-3.5">
              <span className="hidden sm:inline">Start Free Trial</span><span className="sm:hidden">Trial</span><ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

        <main id="overview" className="mx-auto max-w-6xl space-y-8 px-6 py-8">
          <section>
            <p className="text-sm font-medium text-[#1E3A8A] dark:text-blue-300">{storeName}</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100 sm:text-3xl">Good to see you. Let’s grow {storeName}.</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Explore sample store performance. Every change stays in your browser and resets when you leave.</p>
          </section>

          <section aria-label="Store metrics for the last 30 days" className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
            <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 dark:divide-white/[0.06] lg:grid-cols-6 lg:divide-y-0">
            {costCards.map(({ label, value, icon: Icon }) => (
              <article key={label} className="p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
                  <Icon aria-hidden="true" className={`h-4 w-4 ${label === "True net profit" ? "text-emerald-600 dark:text-emerald-400" : "text-[#1E3A8A] dark:text-blue-300"}`} />
                </div>
                <p className={`mt-3 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl ${label === "True net profit" ? "text-emerald-600 dark:text-emerald-400" : "text-slate-900 dark:text-slate-100"}`}>{value}</p>
                <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">Last 30 days · demo data</p>
              </article>
            ))}
            </div>
          </section>

          {isCogsOpen && <section id="quick-sku-cogs" aria-labelledby="sku-cogs-title" className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="sku-cogs-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">Quick SKU COGS Bar</h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Edit cost or shipping to recalculate true profit and trend data immediately.</p>
              </div>
              <span className="rounded-full border border-blue-900/15 bg-blue-950/5 px-2.5 py-1 text-[11px] text-[#1E3A8A] dark:border-blue-400/20 dark:bg-blue-500/10 dark:text-blue-300">Changes saved in demo memory</span>
            </div>
            <div className="space-y-3">
              {products.map((product) => {
                const totalCogs = (product.cogs + product.shipping) * product.unitsSold;
                const barWidth = Math.min(100, (totalCogs / Math.max(...products.map((item) => (item.cogs + item.shipping) * item.unitsSold))) * 100);
                const productMargin = ((product.price - product.cogs - product.shipping) / product.price) * 100;
                return (
                  <div key={product.sku} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/[0.08] dark:bg-[#161920] sm:grid-cols-[minmax(120px,1fr)_1fr_1fr_auto] sm:items-center">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{product.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{product.sku} · {product.unitsSold} units · {product.stock} in stock</p>
                    </div>
                    <div className="min-w-0">
                      <div className="mb-1 flex justify-between text-[10px] text-slate-500 dark:text-slate-400"><span>SKU COGS bar</span><span>{formatCurrency(totalCogs, currency)}</span></div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-[#242832]"><div className="h-full rounded-full bg-[#1E3A8A] transition-all dark:bg-blue-500" style={{ width: `${barWidth}%` }} /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[10px] text-slate-500 dark:text-slate-400">COGS ({currency === "USD" ? "$" : "₹"})
                        <input aria-label={`${product.sku} cost of goods`} type="number" min="0" step="0.01" value={currency === "INR" ? (product.cogs * INR_PER_USD).toFixed(0) : product.cogs} onChange={(event) => updateProduct(product.sku, "cogs", event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-blue-900/15 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100 dark:focus:border-blue-400" />
                      </label>
                      <label className="text-[10px] text-slate-500 dark:text-slate-400">Shipping ({currency === "USD" ? "$" : "₹"})
                        <input aria-label={`${product.sku} shipping cost`} type="number" min="0" step="0.01" value={currency === "INR" ? (product.shipping * INR_PER_USD).toFixed(0) : product.shipping} onChange={(event) => updateProduct(product.sku, "shipping", event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-blue-900/15 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100 dark:focus:border-blue-400" />
                      </label>
                    </div>
                    <span className={`text-right text-xs font-semibold ${productMargin < 15 ? "text-rose-600 dark:text-rose-400" : "text-[#1E3A8A] dark:text-blue-300"}`}>{productMargin.toFixed(0)}% margin</span>
                  </div>
                );
              })}
            </div>
            <form onSubmit={addOrUpdateSku} className="mt-4 grid gap-2 rounded-xl border border-dashed border-slate-300 p-3 dark:border-white/[0.12] sm:grid-cols-6 sm:items-end">
              <label className="text-[10px] text-slate-500 dark:text-slate-400">New SKU
                <input required value={newSku} onChange={(event) => setNewSku(event.target.value)} placeholder="e.g. NS-MUG-06" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-blue-900/15 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100 dark:focus:border-blue-400" />
              </label>
              <label className="text-[10px] text-slate-500 dark:text-slate-400">Product name
                <input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Optional" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-blue-900/15 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100 dark:focus:border-blue-400" />
              </label>
              <label className="text-[10px] text-slate-500 dark:text-slate-400">Cost of goods ({currency === "USD" ? "$" : "₹"})
                <input required type="number" min="0" step="0.01" value={newCogs} onChange={(event) => setNewCogs(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-blue-900/15 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100 dark:focus:border-blue-400" />
              </label>
              <label className="text-[10px] text-slate-500 dark:text-slate-400">Shipping cost ({currency === "USD" ? "$" : "₹"})
                <input required type="number" min="0" step="0.01" value={newShipping} onChange={(event) => setNewShipping(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-blue-900/15 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100 dark:focus:border-blue-400" />
              </label>
              <label className="text-[10px] text-slate-500 dark:text-slate-400">Lead time (days)
                <input required type="number" min="1" step="1" value={newLeadTime} onChange={(event) => setNewLeadTime(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-blue-900/15 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100 dark:focus:border-blue-400" />
              </label>
              <button type="submit" className="h-9 rounded-lg bg-[#1E3A8A] px-3 text-xs font-semibold text-white transition hover:bg-[#172554] dark:bg-blue-600 dark:hover:bg-blue-500">Add SKU</button>
            </form>
            {skuMessage && <p role="status" className="mt-3 text-xs text-emerald-700 dark:text-emerald-300">{skuMessage}</p>}
          </section>}

          <SalesProfitChart data={chartData} range={dateRange} onRangeChange={setDateRange} currencyCode={currency} currencyMultiplier={currency === "INR" ? INR_PER_USD : 1} />

          <div id="diagnostics" className="scroll-mt-32">
            <AmazonDiagnosticsPanel
              storeId="demo-store"
              sampleMode
              onApplyNegativeKeywords={applyDemoNegativeKeywords}
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Try a sample negative-keyword action</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Simulate protecting ad spend and recalculate estimated profit.</p>
              </div>
              <button
                type="button"
                onClick={() => void applyDemoNegativeKeywords()}
                disabled={negativeKeywordsApplied}
                className="rounded-lg bg-[#1E3A8A] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#172554] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {negativeKeywordsApplied ? "Applied in demo" : "Apply sample action"}
              </button>
            </div>
            <DemoDashboardFeatures
              features={mockDemoFeatures}
              currency={currency}
              formatMoney={(value) => formatCurrency(value, currency)}
              showSampleDataLabel
              products={products}
              netProfit={netProfit}
              hideDiagnostics
              onOpenModal={openActionModal}
              onBoostProfit={(amount) => setProfitBoost((current) => current + amount)}
              onOpenRestock={() => setModal("restock")}
              onOpenReturns={() => setModal("returns")}
              onOpenSkuProfit={() => setModal("sku-profit")}
            />
          </div>

          <section id="settings" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24]">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Store settings</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Sample store preferences are local to this demo.</p>
            </div>
            <button type="button" onClick={() => setModal("settings")} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-[#242832]">
              <Settings2 className="h-3.5 w-3.5" /> Edit settings
            </button>
          </section>
        </main>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.currentTarget === event.target) setModal(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="demo-modal-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-5 text-slate-900 shadow-2xl dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100 sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 id="demo-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {modal === "upload-sku" ? "Upload SKU COGS & Lead Times" :
                    modal === "historical-sales" ? "Import Historical Sales" :
                    modal === "baseline" ? "Establish Baseline Store Metrics" :
                    modal === "data-sources" ? "Data Sources & CSV Import" :
                    modal === "settings" ? "Sample Store Settings" :
                    modal === "restock" ? "Restock & Lead-Time Planner" :
                    modal === "returns" ? "Returns & Listing Health" :
                    "SKU Profit & COGS Breakdown"}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Interactive simulation · No account, API, or database required</p>
              </div>
              <button type="button" onClick={() => setModal(null)} aria-label="Close dialog" className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#242832] dark:hover:text-white">✕</button>
            </div>

            {modal === "sku-profit" && (
              <div className="mt-4 space-y-2">
                <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">Unit price less unit COGS and shipping, with estimated monthly unit volume.</p>
                {products.map((product) => (
                  <div key={product.sku} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/[0.08] dark:bg-[#161920]">
                    <div><p className="font-semibold text-slate-900 dark:text-slate-100">{product.name}</p><p className="mt-1 text-slate-500 dark:text-slate-400">{product.sku} · {product.unitsSold} monthly units</p></div>
                    <div className="text-right"><p className="font-medium text-slate-700 dark:text-slate-200">{formatCurrency(product.price, currency)} price</p><p className="mt-1 text-slate-500 dark:text-slate-400">{formatCurrency(product.cogs, currency)} COGS + {formatCurrency(product.shipping, currency)} ship · <span className={product.price - product.cogs - product.shipping < product.price * 0.15 ? "text-rose-600 dark:text-rose-400" : "text-[#1E3A8A] dark:text-blue-300"}>{(((product.price - product.cogs - product.shipping) / product.price) * 100).toFixed(1)}% margin</span></p></div>
                  </div>
                ))}
                <p className="pt-2 text-right text-sm font-semibold text-emerald-700 dark:text-emerald-300">Live estimated net profit: {formatCurrency(netProfit, currency)}</p>
              </div>
            )}

            {(modal === "upload-sku" || modal === "historical-sales" || modal === "data-sources") && (
              <div className="mt-5 space-y-4">
                {(modal === "upload-sku" || modal === "data-sources") && (
                  <form onSubmit={addOrUpdateSku} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.08] dark:bg-[#161920]">
                    <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Upload or update one SKU</h3>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <input value={newSku} onChange={(event) => setNewSku(event.target.value)} placeholder="SKU" aria-label="SKU" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100" />
                      <input type="number" min="0" step="0.01" value={newCogs} onChange={(event) => setNewCogs(event.target.value)} placeholder={`COGS (${currency})`} aria-label="Cost of goods" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100" />
                      <input type="number" min="0" step="0.01" value={newShipping} onChange={(event) => setNewShipping(event.target.value)} placeholder={`Shipping (${currency})`} aria-label="Shipping cost" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100" />
                      <input type="number" min="1" step="1" value={newLeadTime} onChange={(event) => setNewLeadTime(event.target.value)} placeholder="Lead time days" aria-label="Lead time days" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100" />
                    </div>
                    <button type="submit" className="rounded-lg bg-[#1E3A8A] px-3 py-2 text-xs font-semibold text-white dark:bg-blue-600">Save SKU to demo</button>
                  </form>
                )}
                {(modal === "historical-sales" || modal === "data-sources") && (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.08] dark:bg-[#161920]">
                    <div><h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Import historical sales CSV</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">CSV should include a Sales, Revenue, Amount, or Total column.</p></div>
                    <input type="file" accept=".csv,text/csv" onChange={(event) => setQuickImportFile(event.target.files?.[0] ?? null)} className="block w-full text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-200 file:px-3 file:py-2 file:text-xs file:text-slate-700 dark:file:bg-[#242832] dark:file:text-slate-200" />
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => void importHistoricalFile(quickImportFile)} className="rounded-lg bg-[#1E3A8A] px-3 py-2 text-xs font-semibold text-white dark:bg-blue-600">Import selected CSV</button>
                      <button type="button" onClick={importSampleHistory} className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 hover:bg-slate-100 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-[#242832]">Use sample CSV</button>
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
                <div className="rounded-xl border border-blue-900/15 bg-blue-950/5 p-4 text-sm leading-6 text-slate-700 dark:border-blue-400/20 dark:bg-blue-500/10 dark:text-slate-300">The simulated baseline uses the latest 30 days of sales, ad spend, marketplace fees, SKU COGS, and shipping to refresh the forecast.</div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Preview: +{formatCurrency(8400, currency)} modeled sales and +{formatCurrency(1764, currency)} estimated profit.</p>
                <button type="button" onClick={() => { setGrossSalesBoost((value) => value + 8400); setProfitBoost((value) => value + 1764); setImportMessage("Baseline metrics applied. Dashboard cards and trend chart updated."); }} className="rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white dark:bg-blue-600">Approve move</button>
                {importMessage && <p role="status" className="text-xs text-emerald-300">{importMessage}</p>}
              </div>
            )}

            {modal === "restock" && (
              <div className="mt-5 space-y-3">
                {products.filter((product) => product.stock < 100).map((product) => <div key={product.sku} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/[0.08] dark:bg-[#161920]"><div><p className="font-semibold text-slate-900 dark:text-slate-100">{product.sku} · {product.name}</p><p className="mt-1 text-slate-500 dark:text-slate-400">{product.stock} units left · {product.leadTime} day supplier lead time</p></div><span className="rounded-full bg-amber-500/10 px-2 py-1 text-amber-800 dark:text-amber-300">Reorder soon</span></div>)}
                <p className="text-xs text-slate-500 dark:text-slate-400">Planner estimate: prioritize two SKUs; suggested order quantity uses 30-day sample velocity.</p>
              </div>
            )}

            {modal === "returns" && (
              <div className="mt-5 space-y-3 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/[0.08] dark:bg-[#161920]"><p className="font-semibold text-slate-900 dark:text-slate-100">Return reasons · last 30 days</p><p className="mt-3 text-slate-500 dark:text-slate-400">“Size / fit not as expected” <span className="float-right text-slate-700 dark:text-slate-200">38%</span></p><p className="mt-2 text-slate-500 dark:text-slate-400">“Arrived damaged” <span className="float-right text-slate-700 dark:text-slate-200">27%</span></p><p className="mt-2 text-slate-500 dark:text-slate-400">“Not as described” <span className="float-right text-slate-700 dark:text-slate-200">19%</span></p></div>
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4 text-amber-800 dark:text-amber-200">Listing check: 1 image-alt mismatch and 1 detail-page bullet flagged for review.</div>
              </div>
            )}

            {modal === "settings" && (
              <form className="mt-5 space-y-4" onSubmit={(event) => { event.preventDefault(); setModal(null); }}>
                <label className="block text-xs text-slate-500 dark:text-slate-400">Sample store name<input value={storeName} onChange={(event) => setStoreName(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-blue-900/15 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100 dark:focus:border-blue-400" /></label>
                <p className="text-xs text-slate-500 dark:text-slate-400">Currency display is controlled from the header. Preferences and edits reset when the demo ends.</p>
                <button type="submit" className="rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white dark:bg-blue-600">Save demo settings</button>
              </form>
            )}
          </section>
        </div>
      )}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
        aria-pressed={isDarkMode}
        className="fixed bottom-5 left-5 z-30 inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/85 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur-md opacity-80 transition hover:opacity-100 hover:border-slate-300 hover:text-slate-900 dark:border-white/[0.08] dark:bg-[#1A1D24]/85 dark:text-slate-400 dark:hover:text-white"
      >
        {isDarkMode ? <><Sun className="h-3.5 w-3.5" /><span>Light</span></> : <><Moon className="h-3.5 w-3.5" /><span>Dark</span></>}
      </button>
    </div>
  );
}
