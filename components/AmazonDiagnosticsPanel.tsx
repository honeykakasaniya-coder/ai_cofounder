'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Papa from 'papaparse';
import { createClient } from '@supabase/supabase-js';
import { LockKeyhole } from 'lucide-react';
import type {
  BleederSku,
  DiagnosticSummary,
  HighReturnSku,
  NegativeKeywordDiagnostic,
  StockoutRisk,
} from '@/lib/amazonParsers';
import { mockStoreData } from '@/lib/mockStoreData';
import ApproveNegativeKeywordsModal, {
  type WastedSearchTerm,
} from '@/components/ApproveNegativeKeywordsModal';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface SkuRow {
  id: string;
  sku: string;
  cogs: number;
  lead_time_days: number;
}

interface NegativeKeywordData {
  term: string;
  spend: number;
  clicks: number;
  campaignName?: string;
  adGroupName?: string;
}

interface AmazonDiagnosticsPanelProps {
  storeId: string;
  sampleMode?: boolean;
  onDiagnosticsUpdated?: () => void;
  onAskAi?: (prompt: string) => void;
  onApplyNegativeKeywords: () => Promise<boolean>;
  isAutoSynced?: boolean;
  lastSyncedAt?: string | null;
  csvFallbackRequest?: number;
  plan?: string;
  onUpgrade?: () => void;
}

type ModuleType = 'transactions' | 'ads' | 'inventory' | 'returns' | null;

const sampleGrossSales = mockStoreData.dailyMetrics.reduce(
  (total, point) => total + point.grossSales,
  0,
);
const sampleNetProfit = mockStoreData.dailyMetrics.reduce(
  (total, point) => total + point.netProfit,
  0,
);

const sampleDiagnostics: Record<string, DiagnosticSummary> = {
  transactions: {
    totalGrossSales: sampleGrossSales,
    totalNetProfit: sampleNetProfit,
    bleederCount: 2,
    bleederSkus: [
      {
        sku: 'NS-BLD-04',
        sales: 18000,
        fees: 2400,
        netProfit: -11000,
        marginPct: -61.1,
        missingCogs: false,
      },
      {
        sku: 'NS-PET-03',
        sales: 26000,
        fees: 3400,
        netProfit: 3200,
        marginPct: 12.3,
        missingCogs: false,
      },
    ],
  },
  ads: {
    totalWastedSpend: 18400,
    wastedTermCount: 3,
    topNegativeKeywords: [
      { term: 'free product samples', clicks: 12, spend: 850 },
      { term: 'product repair service', clicks: 9, spend: 640 },
      { term: 'used product replacement parts', clicks: 7, spend: 520 },
    ],
  },
  inventory: {
    stockoutCount: 3,
    overstockCount: 1,
    stockoutRisks: [
      { sku: 'NS-PET-03', available: 17, inbound: 0, daysOfCover: 8, leadTime: 14 },
      { sku: 'NS-BTL-01', available: 24, inbound: 0, daysOfCover: 9, leadTime: 18 },
      { sku: 'NS-LMP-02', available: 12, inbound: 0, daysOfCover: 6, leadTime: 12 },
    ],
    overstockTraps: [
      { sku: 'NS-TWL-05', available: 132, daysOfCover: 74 },
    ],
  },
  returns: {
    totalReturns: 2,
    highReturnSkus: [
      { sku: 'NS-PET-03', count: 8, reasons: ['Size'], comments: ['Smaller than expected'] },
      { sku: 'NS-BLD-04', count: 5, reasons: ['Performance'], comments: ['Did not blend'] },
    ],
  },
  health: {
    suppressedCount: 1,
    suppressedListings: [
      { sku: 'NS-LMP-02', status: 'Suppressed', reason: 'Missing product detail' },
    ],
  },
};

export default function AmazonDiagnosticsPanel({
  storeId,
  sampleMode = false,
  onDiagnosticsUpdated,
  onAskAi,
  onApplyNegativeKeywords,
  isAutoSynced = false,
  lastSyncedAt = null,
  csvFallbackRequest = 0,
  plan = 'growth',
  onUpgrade,
}: AmazonDiagnosticsPanelProps) {
  const [diagnostics, setDiagnostics] = useState<Record<string, DiagnosticSummary>>({});
  const [skus, setSkus] = useState<SkuRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [isNegKeywordModalOpen, setIsNegKeywordModalOpen] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<ModuleType>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedKeywords, setCopiedKeywords] = useState(false);
  const [savingSku, setSavingSku] = useState<string | null>(null);
  const activeDiagnostics = sampleMode ? sampleDiagnostics : diagnostics;
  const starterLocked = plan === 'starter';

  const StarterLockOverlay = () =>
    starterLocked ? (
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-background/70 px-4 text-center backdrop-blur-sm dark:border-white/[0.08]">
        <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white/80 text-slate-700 dark:border-white/[0.12] dark:bg-[#1A1D24] dark:text-slate-200">
          <LockKeyhole className="h-4 w-4" />
        </span>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onUpgrade?.();
          }}
          className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#172554]"
        >
          Unlock with 30-Day Free Trial
        </button>
      </div>
    ) : null;

  const loadData = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return;

    const [{ data: diagRows }, { data: skuRows }] = await Promise.all([
      supabase
        .from('store_diagnostics')
        .select('report_type, summary_json, uploaded_at')
        .eq('user_id', session.user.id),
      supabase
        .from('sku_master')
        .select('id, sku, cogs, lead_time_days')
        .eq('user_id', session.user.id)
        .order('sku', { ascending: true }),
    ]);

    if (diagRows) {
      const mapped: Record<string, DiagnosticSummary> = {};
      diagRows.forEach((row) => {
        mapped[row.report_type] = row.summary_json as DiagnosticSummary;
      });
      setDiagnostics(mapped);
    }

    if (skuRows) {
      setSkus(skuRows as SkuRow[]);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  useEffect(() => {
    if (csvFallbackRequest > 0) {
      setStatusMsg(null);
      setShowUploadModal(true);
    }
  }, [csvFallbackRequest]);

  const parseSingleCsv = (file: File): Promise<Record<string, string>[]> => {
    return new Promise(async (resolve, reject) => {
      try {
        const rawText = await file.text();
        const lines = rawText.split(/\r?\n/);

        const headerIdx = lines.findIndex((line) => {
          const lower = line.toLowerCase();
          return (
            (lower.includes('sku') ||
              lower.includes('asin') ||
              lower.includes('order id') ||
              lower.includes('customer search term')) &&
            (lower.includes('date') ||
              lower.includes('sales') ||
              lower.includes('spend') ||
              lower.includes('quantity') ||
              lower.includes('total') ||
              lower.includes('reason') ||
              lower.includes('status'))
          );
        });

        const cleanedCsv =
          headerIdx > 0 ? lines.slice(headerIdx).join('\n') : rawText;

        Papa.parse<Record<string, string>>(cleanedCsv, {
          header: true,
          skipEmptyLines: true,
          complete: (results) => resolve(results.data),
          error: (err: Error) => reject(new Error(err.message)),
        });
      } catch (err) {
        reject(err);
      }
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    setStatusMsg(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setStatusMsg({ type: 'error', text: 'Please sign in first.' });
        setUploading(false);
        return;
      }

      const analyzedTypes: string[] = [];
      const errors: string[] = [];

      for (const file of files) {
        try {
          const rows = await parseSingleCsv(file);
          const trimmedRows = Array.isArray(rows) ? rows.slice(0, 1500) : [];

          const res = await fetch('/api/diagnostics/upload', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({ rows: trimmedRows }),
          });

          const rawBody = await res.text();
          const data = rawBody ? JSON.parse(rawBody) : {};

          if (!res.ok) {
            errors.push(`${file.name}: ${data.error || `HTTP ${res.status}`}`);
          } else {
            analyzedTypes.push(String(data.reportType).toUpperCase());
          }
        } catch (err) {
          errors.push(
            `${file.name}: ${err instanceof Error ? err.message : 'Failed to parse'}`
          );
        }
      }

      if (analyzedTypes.length > 0) {
        setStatusMsg({
          type: 'success',
          text: `Synced ${analyzedTypes.join(', ')} report(s)! All metrics cached and saved.`,
        });
        await loadData();
        if (onDiagnosticsUpdated) onDiagnosticsUpdated();
        if (errors.length === 0) {
          setTimeout(() => setShowUploadModal(false), 1200);
        }
      } else {
        setStatusMsg({
          type: 'error',
          text: errors.join(' | ') || 'Could not process selected CSV file(s).',
        });
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSkuFieldChange = (
    id: string,
    field: 'cogs' | 'lead_time_days',
    value: string
  ) => {
    const numeric = Number(value);
    setSkus((prev) =>
      prev.map((row) =>
        row.id === id
          ? { ...row, [field]: Number.isNaN(numeric) ? 0 : numeric }
          : row
      )
    );
  };

  const handleUpdateSku = async (skuItem: SkuRow) => {
    setSavingSku(skuItem.sku);
    await supabase
      .from('sku_master')
      .update({
        cogs: Number(skuItem.cogs) || 0,
        lead_time_days: Number(skuItem.lead_time_days) || 14,
      })
      .eq('id', skuItem.id);
    setSavingSku(null);
  };

  const copyNegativeKeywords = () => {
    const keywords = activeDiagnostics.ads?.topNegativeKeywords
      ?.map((k) => k.term)
      .join('\n');
    if (!keywords) return;
    navigator.clipboard.writeText(keywords);
    setCopiedKeywords(true);
    setTimeout(() => setCopiedKeywords(false), 2500);
  };

  const triggerAiPrompt = (prompt: string) => {
    setActiveDrawer(null);
    if (onAskAi) {
      onAskAi(prompt);
    }
  };

  const bleederList = activeDiagnostics.transactions?.bleederSkus || [];
  const negativeList: NegativeKeywordData[] = activeDiagnostics.ads?.topNegativeKeywords || [];
  const stockoutList = activeDiagnostics.inventory?.stockoutRisks || [];
  const returnList = activeDiagnostics.returns?.highReturnSkus || [];
  const negativeKeywordCandidates: WastedSearchTerm[] = activeDiagnostics.ads
    ? negativeList.slice(0, 5).map((keyword) => ({
        searchTerm: keyword.term,
        campaignName: keyword.campaignName || 'Sponsored Products campaign',
        adGroupName: keyword.adGroupName || 'Search terms',
        wastedSpend: Number(keyword.spend) || 0,
        clicks: Number(keyword.clicks) || 0,
      }))
    : [
        {
          searchTerm: 'free product samples',
          campaignName: 'Sample Sponsored Products campaign',
          adGroupName: 'Sample search terms',
          wastedSpend: 850,
          clicks: 12,
        },
        {
          searchTerm: 'product repair service',
          campaignName: 'Sample Sponsored Products campaign',
          adGroupName: 'Sample search terms',
          wastedSpend: 640,
          clicks: 9,
        },
        {
          searchTerm: 'used product replacement parts',
          campaignName: 'Sample Sponsored Products campaign',
          adGroupName: 'Sample search terms',
          wastedSpend: 520,
          clicks: 7,
        },
      ];

  const q = searchQuery.trim().toLowerCase();

  return (
    <section className="mt-8 space-y-5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100 sm:p-5">
      {/* Clean Executive Header */}
      <header className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200/90 bg-gradient-to-r from-blue-50/80 via-white to-teal-50/60 px-6 py-5 dark:border-white/[0.08] dark:from-[#1A1D24] dark:via-[#161920] dark:to-[#1B2426] md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Store Profit & Margin Audit
            </h2>
            {sampleMode ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-900/15 bg-blue-950/5 px-2.5 py-0.5 text-[11px] font-medium text-[#1E3A8A] dark:border-blue-300/20 dark:bg-blue-500/10 dark:text-blue-300">
                Sample Data Preview
              </span>
            ) : isAutoSynced ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Auto-Sync Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                Awaiting Live Sync
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Click any diagnostic module below to inspect SKU-level profit leaks, wasted ad spend, and inventory risks.
            {lastSyncedAt && ` • Last synced ${new Date(lastSyncedAt).toLocaleDateString()}`}
          </p>
        </div>

      </header>

      {/* 4 Clean Clickable Summary Cards (No crowded inline tables) */}
      <main className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Card 1 */}
        <article
          onClick={() => {
            setSearchQuery('');
            setActiveDrawer('transactions');
          }}
          className="group cursor-pointer rounded-xl border border-slate-200/90 bg-white p-5 text-slate-900 shadow-xs transition hover:border-blue-900/30 hover:shadow-sm dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100 dark:hover:border-blue-400 dark:hover:bg-[#1A1D24]"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              1. True Net Profit & Bleeder SKUs
            </h3>
            <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              Transactions
            </span>
          </div>

          {activeDiagnostics.transactions ? (
            <div className="mt-4">
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                ₹{activeDiagnostics.transactions.totalNetProfit?.toLocaleString()}{' '}
                <span className="text-xs font-normal text-slate-600 dark:text-slate-400">
                  net after Amazon fees & COGS
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {activeDiagnostics.transactions.bleederCount ?? bleederList.length} SKU(s) under 15% net margin
              </p>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
              No transaction data yet. Import a Date Range Transaction CSV or enable SP-API sync.
            </p>
          )}
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs font-medium text-[#1E3A8A] dark:border-white/[0.06] dark:text-blue-300">
            <span>Inspect SKU profit & COGS breakdown</span>
            <span className="transition-transform group-hover:translate-x-1">→</span>
          </div>
        </article>

        {/* Card 2 */}
        <div className="relative">
        <article
          onClick={() => {
            setSearchQuery('');
            setActiveDrawer('ads');
          }}
          className="group cursor-pointer rounded-xl border border-slate-200/90 bg-white p-5 text-slate-900 shadow-xs transition hover:border-blue-900/30 hover:shadow-sm dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100 dark:hover:border-blue-400 dark:hover:bg-[#1A1D24]"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2. Ad Spend Leak & Negative Keywords
            </h3>
            <span className="rounded-md border border-blue-900/15 bg-blue-950/5 px-2.5 py-0.5 text-[11px] font-medium text-[#1E3A8A] dark:border-blue-300/20 dark:bg-blue-500/10 dark:text-blue-300">
              Ads Report
            </span>
          </div>

          {activeDiagnostics.ads ? (
            <div className="mt-4">
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                ₹{activeDiagnostics.ads.totalWastedSpend?.toLocaleString()}{' '}
                <span className="text-xs font-normal text-slate-600 dark:text-slate-400">
                  wasted on 0-order clicks
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {negativeList.length} negative keyword candidates ready to block
              </p>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
              No ads report yet. Import a Sponsored Products Search Term CSV to detect wasted clicks.
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-white/[0.06]">
            <div className="flex items-center gap-1 text-xs font-medium text-[#1E3A8A] dark:text-blue-300">
              <span>View all wasted search terms</span>
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </div>
            {!sampleMode && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setIsNegKeywordModalOpen(true);
                }}
                className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#172554]"
              >
                Apply Negative Keywords to Amazon
                {plan !== 'scale' && (
                  <span className="ml-1.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    2 credits
                  </span>
                )}
              </button>
            )}
          </div>
        </article>
        <StarterLockOverlay />
        </div>

        {/* Card 3 */}
        <div className="relative">
        <article
          onClick={() => {
            setSearchQuery('');
            setActiveDrawer('inventory');
          }}
          className="group cursor-pointer rounded-xl border border-slate-200/90 bg-white p-5 text-slate-900 shadow-xs transition hover:border-blue-900/30 hover:shadow-sm dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100 dark:hover:border-blue-400 dark:hover:bg-[#1A1D24]"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              3. Stockout & Overstock Cash Radar
            </h3>
            <span className="rounded-md bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
              FBA Inventory
            </span>
          </div>

          {activeDiagnostics.inventory ? (
            <div className="mt-4">
              <div className="flex items-baseline gap-4">
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {activeDiagnostics.inventory.stockoutCount ?? 0}{' '}
                  <span className="text-xs font-normal text-slate-600 dark:text-slate-400">stockout risks</span>
                </p>
                <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {activeDiagnostics.inventory.overstockCount ?? 0}{' '}
                  <span className="text-xs font-normal text-slate-600 dark:text-slate-400">overstock</span>
                </p>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Calculated against your supplier lead times
              </p>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
              No inventory data yet. Import an FBA Inventory CSV or sync via SP-API.
            </p>
          )}
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs font-medium text-[#1E3A8A] dark:border-white/[0.06] dark:text-blue-300">
            <span>Open restock & lead-time planner</span>
            <span className="transition-transform group-hover:translate-x-1">→</span>
          </div>
        </article>
        <StarterLockOverlay />
        </div>

        {/* Card 4 */}
        <div className="relative">
        <article
          onClick={() => {
            setSearchQuery('');
            setActiveDrawer('returns');
          }}
          className="group cursor-pointer rounded-xl border border-slate-200/90 bg-white p-5 text-slate-900 shadow-xs transition hover:border-blue-900/30 hover:shadow-sm dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100 dark:hover:border-blue-400 dark:hover:bg-[#1A1D24]"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              4. Returns & Listing Health Shield
            </h3>
            <span className="rounded-md border border-blue-900/15 bg-blue-950/5 px-2.5 py-0.5 text-[11px] font-medium text-[#1E3A8A] dark:border-blue-300/20 dark:bg-blue-500/10 dark:text-blue-300">
              Returns / Quality
            </span>
          </div>

          {activeDiagnostics.returns || activeDiagnostics.health ? (
            <div className="mt-4">
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {returnList.length}{' '}
                <span className="text-xs font-normal text-slate-600 dark:text-slate-400">
                  high-return SKU(s) flagged
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {activeDiagnostics.health?.suppressedCount ?? 0} suppressed or inactive listing(s)
              </p>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
              No returns report yet. Import a Customer Returns or Listing Quality CSV.
            </p>
          )}
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs font-medium text-[#1E3A8A] dark:border-white/[0.06] dark:text-blue-300">
            <span>Inspect return reasons & listing defects</span>
            <span className="transition-transform group-hover:translate-x-1">→</span>
          </div>
        </article>
        <StarterLockOverlay />
        </div>
      </main>

      {/* MODAL: Data Sources & Manual CSV Upload */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-300/80 bg-[#F8FAFC] p-6 shadow-2xl dark:border-white/[0.08] dark:bg-[#1A1D24]">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-white/[0.08]">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Import Seller Central Reports
              </h3>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="rounded-lg px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#242832] dark:hover:text-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-300/80 bg-slate-100/70 p-4 dark:border-white/[0.08] dark:bg-[#161920]">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Automatic Daily Sync (Amazon SP-API)
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {isAutoSynced
                    ? 'Connected! Your orders, fees, and FBA inventory update automatically every 24 hours without CSV uploads.'
                    : 'Once your Amazon Seller Central developer app is approved, data syncs daily automatically. Until then, upload any Amazon CSV below.'}
                </p>
              </div>

              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-100/70 p-5 text-center dark:border-white/[0.08] dark:bg-[#161920]">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Supports Date Range Transactions, Sponsored Products Search Terms, FBA Inventory, Customer Returns, and Listing Quality reports.
                </p>
                <label className="mt-3 inline-flex cursor-pointer items-center justify-center rounded-xl bg-[#1E3A8A] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#172554]">
                  {uploading
                    ? 'Syncing Amazon Report(s)...'
                    : '+ Upload Amazon Report CSV(s)'}
                  <input
                    type="file"
                    multiple
                    accept=".csv,.tsv,.txt"
                    onChange={handleFileUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>

              {statusMsg && (
                <p
                  className={`rounded-xl px-4 py-2.5 text-xs ${
                    statusMsg.type === 'success'
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {statusMsg.text}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SLIDE-OVER DETAIL DRAWER */}
      {activeDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-300/80 bg-[#F8FAFC] shadow-2xl dark:border-white/[0.08] dark:bg-[#1A1D24]">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-300/80 px-6 py-5 dark:border-white/[0.08]">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {activeDrawer === 'transactions' && 'True Net Profit & Bleeder SKUs'}
                  {activeDrawer === 'ads' && 'Ad Spend Leaks & Negative Keywords'}
                  {activeDrawer === 'inventory' && 'FBA Stockout & Overstock Radar'}
                  {activeDrawer === 'returns' && 'Returns & Listing Health Shield'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  Detailed SKU diagnostics • Click any item to have your Margin.os assistant generate a fix
                  </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-300 dark:hover:bg-[#242832]"
              >
                Close ✕
              </button>
            </div>

            {/* Search / Filter Bar */}
            <div className="border-b border-slate-200 px-6 py-3 dark:border-white/[0.08]">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by SKU or keyword..."
                className="w-full rounded-xl border border-slate-300 bg-slate-100/70 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            {/* Drawer Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* 1. TRANSACTIONS DRAWER */}
              {activeDrawer === 'transactions' && (
                <>
                  <div className="space-y-2.5">
                    {bleederList
                        .filter((b: BleederSku) => !q || b.sku.toLowerCase().includes(q))
                        .map((b: BleederSku) => (
                        <div
                          key={b.sku}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300/80 bg-[#F8FAFC] p-4 shadow-2xs dark:border-white/[0.08] dark:bg-[#161920]"
                        >
                          <div>
                            <p className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">{b.sku}</p>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                              Net Profit:{' '}
                              <span className={b.netProfit < 0 ? 'text-rose-700' : 'text-emerald-700'}>
                                ₹{b.netProfit?.toLocaleString()} ({b.marginPct}% margin)
                              </span>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              triggerAiPrompt(
                                `Analyze SKU ${b.sku} which has a ${b.marginPct}% net margin (₹${b.netProfit} net profit). How do I stop the margin leak on Amazon India?`
                              )
                            }
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
                          >
                            Ask AI to Fix →
                          </button>
                        </div>
                      ))}
                    {bleederList.length === 0 && (
                      <p className="rounded-xl border border-slate-300/80 bg-[#F8FAFC] p-4 text-xs text-slate-600 shadow-2xs dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-400">
                        No bleeder SKUs detected yet. Upload a Date Range Transaction report first.
                      </p>
                    )}
                  </div>

                  {skus.length > 0 && (
                    <div className="rounded-xl border border-slate-300/80 bg-[#F8FAFC] p-4 shadow-2xs dark:border-white/[0.08] dark:bg-[#161920]">
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        SKU Landed Cost (COGS) & Supplier Lead Time
                      </h3>
                      <p className="mt-0.5 mb-3 text-[11px] text-slate-600 dark:text-slate-400">
                        Update your unit cost below so future syncs compute exact net profit.
                      </p>
                      <div className="space-y-2">
                        {skus
                          .filter((s) => !q || s.sku.toLowerCase().includes(q))
                          .map((item) => (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-300 bg-slate-100/70 px-3 py-2 text-xs dark:border-white/[0.08] dark:bg-[#1A1D24]"
                            >
                              <code className="min-w-[110px] font-mono text-slate-900 dark:text-slate-100">{item.sku}</code>
                              <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                COGS (₹):
                                <input
                                  type="number"
                                  value={item.cogs}
                                  onChange={(e) => handleSkuFieldChange(item.id, 'cogs', e.target.value)}
                                  className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-slate-900 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100"
                                />
                              </label>
                              <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                Lead Days:
                                <input
                                  type="number"
                                  value={item.lead_time_days}
                                  onChange={(e) => handleSkuFieldChange(item.id, 'lead_time_days', e.target.value)}
                                  className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-slate-900 dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-100"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => handleUpdateSku(item)}
                                disabled={savingSku === item.sku}
                                className="rounded-lg bg-[#1E3A8A] px-3 py-1 font-medium text-white hover:bg-[#172554]"
                              >
                                {savingSku === item.sku ? 'Saving...' : 'Save'}
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* 2. ADS DRAWER */}
              {activeDrawer === 'ads' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3.5 dark:border-blue-400/20 dark:bg-blue-500/10">
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      Review wasted search terms and approve negative keywords for Amazon.
                    </p>
                    {!sampleMode && (
                      <button
                        type="button"
                        onClick={() => setIsNegKeywordModalOpen(true)}
                        className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#172554]"
                      >
                        Apply Negative Keywords to Amazon
                        {plan !== 'scale' && (
                          <span className="ml-1.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-white">
                            2 credits
                          </span>
                        )}
                      </button>
                    )}
                  </div>

                  {negativeList.length > 0 && (
                    <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 p-3.5 dark:border-blue-400/20 dark:bg-blue-500/10">
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        Copy all {negativeList.length} zero-order terms to paste into Amazon Campaign Manager
                      </p>
                      <button
                        type="button"
                        onClick={copyNegativeKeywords}
                        className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#172554]"
                      >
                        {copiedKeywords ? 'Copied!' : 'Copy All Keywords'}
                      </button>
                    </div>
                  )}

                  {negativeList
                    .filter((k: NegativeKeywordDiagnostic) => !q || k.term.toLowerCase().includes(q))
                    .map((k: NegativeKeywordDiagnostic, idx: number) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-300/80 bg-[#F8FAFC] p-4 shadow-2xs dark:border-white/[0.08] dark:bg-[#161920]"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{k.term}</p>
                          <p className="mt-0.5 text-xs text-rose-700">
                            {k.clicks} clicks • ₹{k.spend} wasted (0 orders)
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            triggerAiPrompt(
                              `Search term "${k.term}" spent ₹${k.spend} across ${k.clicks} clicks with 0 orders. Should I add it as Negative Exact or Negative Phrase?`
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
                        >
                          Ask AI →
                        </button>
                      </div>
                    ))}

                  {negativeList.length === 0 && (
                    <div className="space-y-3 rounded-xl border border-slate-300/80 bg-[#F8FAFC] p-4 text-xs text-slate-600 shadow-2xs dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-400">
                      <p>
                        No wasted ad search terms detected yet. Upload a Sponsored Products Search Term CSV (or sync via SP-API) to inspect 0-order clicks.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDrawer(null);
                          setShowUploadModal(true);
                        }}
                        className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 font-medium text-white hover:bg-[#172554]"
                      >
                        + Upload Search Term Report
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* 3. INVENTORY DRAWER */}
              {activeDrawer === 'inventory' && (
                <div className="space-y-2.5">
                  {stockoutList
                    .filter((s: StockoutRisk) => !q || s.sku.toLowerCase().includes(q))
                    .map((s: StockoutRisk) => (
                      <div
                        key={s.sku}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-300/80 bg-[#F8FAFC] p-4 shadow-2xs dark:border-white/[0.08] dark:bg-[#161920]"
                      >
                        <div>
                          <p className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">{s.sku}</p>
                          <p className="mt-0.5 text-xs text-rose-700">
                            {s.daysOfCover} days of cover left (Supplier lead time: {s.leadTime} days)
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            triggerAiPrompt(
                              `SKU ${s.sku} only has ${s.daysOfCover} days of FBA inventory cover left, while supplier lead time is ${s.leadTime} days. Calculate a reorder plan to prevent rank loss.`
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
                        >
                          Plan Reorder →
                        </button>
                      </div>
                    ))}

                  {stockoutList.length === 0 && (
                    <div className="space-y-3 rounded-xl border border-slate-300/80 bg-[#F8FAFC] p-4 text-xs text-slate-600 shadow-2xs dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-400">
                      <p>
                        No stockout or overstock risks detected yet. Upload an FBA Inventory CSV (or sync via SP-API) to forecast days of cover.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDrawer(null);
                          setShowUploadModal(true);
                        }}
                        className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 font-semibold text-white hover:bg-[#172554]"
                      >
                        + Upload FBA Inventory Report
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* 4. RETURNS & HEALTH DRAWER */}
              {activeDrawer === 'returns' && (
                <div className="space-y-2.5">
                  {returnList
                    .filter((r: HighReturnSku) => !q || r.sku.toLowerCase().includes(q))
                    .map((r: HighReturnSku) => (
                      <div
                        key={r.sku}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-300/80 bg-[#F8FAFC] p-4 shadow-2xs dark:border-white/[0.08] dark:bg-[#161920]"
                      >
                        <div>
                          <p className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">{r.sku}</p>
                          <p className="mt-0.5 text-xs text-amber-800">
                            {r.count} returns • Reasons: {r.reasons?.join(', ') || 'N/A'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            triggerAiPrompt(
                              `SKU ${r.sku} received ${r.count} customer returns with reasons: ${r.reasons?.join(', ')}. Suggest listing copy and packaging fixes.`
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-300 dark:hover:bg-[#242832]"
                        >
                          Fix Listing →
                        </button>
                      </div>
                    ))}

                  {returnList.length === 0 && (
                    <div className="space-y-3 rounded-xl border border-slate-300/80 bg-[#F8FAFC] p-4 text-xs text-slate-600 shadow-2xs dark:border-white/[0.08] dark:bg-[#161920] dark:text-slate-400">
                      <p>
                        No high-return SKUs or suppressed listings detected yet. Upload an FBA Customer Returns or Listing Quality CSV to inspect defects.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDrawer(null);
                          setShowUploadModal(true);
                        }}
                        className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 font-medium text-white hover:bg-[#172554]"
                      >
                        + Upload Returns / Quality Report
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ApproveNegativeKeywordsModal
        isOpen={!sampleMode && isNegKeywordModalOpen}
        onClose={() => setIsNegKeywordModalOpen(false)}
        storeId={storeId}
        candidates={negativeKeywordCandidates}
        onBeforeExecute={onApplyNegativeKeywords}
      />
    </section>
  );
}