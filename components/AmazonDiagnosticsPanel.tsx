'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Papa from 'papaparse';
import { createClient } from '@supabase/supabase-js';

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

interface AmazonDiagnosticsPanelProps {
  onDiagnosticsUpdated?: () => void;
}

export default function AmazonDiagnosticsPanel({
  onDiagnosticsUpdated,
}: AmazonDiagnosticsPanelProps) {
  const [diagnostics, setDiagnostics] = useState<Record<string, any>>({});
  const [skus, setSkus] = useState<SkuRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedKeywords, setCopiedKeywords] = useState(false);
  const [savingSku, setSavingSku] = useState<string | null>(null);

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
      const mapped: Record<string, any> = {};
      diagRows.forEach((row) => {
        mapped[row.report_type] = row.summary_json;
      });
      setDiagnostics(mapped);
    }

    if (skuRows) {
      setSkus(skuRows as SkuRow[]);
    }
  }, []);

 const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setStatusMsg(null);

    try {
      const rawText = await file.text();
      const lines = rawText.split(/\r?\n/);

      // Find the real Amazon header row (skipping top summary/metadata lines)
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

      const cleanedCsv = headerIdx > 0 ? lines.slice(headerIdx).join('\n') : rawText;

      Papa.parse(cleanedCsv, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          try {
            const {
              data: { session },
            } = await supabase.auth.getSession();
            if (!session) {
              setStatusMsg({ type: 'error', text: 'Please sign in first.' });
              setUploading(false);
              return;
            }

            const res = await fetch('/api/diagnostics/upload', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${session.access_token}`,
              },
              body: JSON.stringify({ rows: results.data }),
            });

            const data = await res.json();
            if (!res.ok) {
              setStatusMsg({
                type: 'error',
                text: data.error || 'Could not process CSV.',
              });
            } else {
              setStatusMsg({
                type: 'success',
                text: `Analyzed ${String(data.reportType).toUpperCase()} report! AI Co-Founder insights updated.`,
              });
              await loadData();
              if (onDiagnosticsUpdated) onDiagnosticsUpdated();
            }
          } catch (err: any) {
            setStatusMsg({
              type: 'error',
              text: err.message || 'Upload failed.',
            });
          } finally {
            setUploading(false);
            e.target.value = '';
          }
        },
        error: (err: any) => {
          setStatusMsg({
            type: 'error',
            text: `CSV Parse Error: ${err.message}`,
          });
          setUploading(false);
        },
      });
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err.message || 'Could not read file.',
      });
      setUploading(false);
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
    const keywords = diagnostics.ads?.topNegativeKeywords
      ?.map((k: any) => k.term)
      .join('\n');
    if (!keywords) return;
    navigator.clipboard.writeText(keywords);
    setCopiedKeywords(true);
    setTimeout(() => setCopiedKeywords(false), 2500);
  };

  const bleederList = diagnostics.transactions?.bleederSkus || [];
  const negativeList = diagnostics.ads?.topNegativeKeywords || [];
  const stockoutList = diagnostics.inventory?.stockoutRisks || [];
  const returnList = diagnostics.returns?.highReturnSkus || [];

  return (
    <section className="mt-8 space-y-6">
      <header className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-lg font-semibold text-white">
              6-in-1 Amazon Profit and Risk Diagnostics
            </h2>
            <p className="text-sm text-slate-400">
              Upload any Amazon CSV (Transaction, Ads Search Term, FBA Inventory, Returns, or Listing Quality) to detect leaks automatically.
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500">
            {uploading ? 'Analyzing Report...' : '+ Upload Amazon CSV'}
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>

        {statusMsg && (
          <p
            className={`mt-4 rounded-lg px-4 py-2.5 text-sm ${
              statusMsg.type === 'success'
                ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            {statusMsg.text}
          </p>
        )}
      </header>

      <main className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">
              1. True Net Profit and Bleeder SKUs
            </h3>
            <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-400">
              Transactions
            </span>
          </div>
          {diagnostics.transactions ? (
            <div className="mt-3 space-y-2">
              <p className="text-2xl font-bold text-white">
                {diagnostics.transactions.totalNetProfit?.toLocaleString()}{' '}
                <span className="text-xs font-normal text-slate-400">
                  net after fees and COGS
                </span>
              </p>
              <p className="text-xs text-amber-400">
                {diagnostics.transactions.bleederCount} SKU(s) below 15% net margin
              </p>
              <div className="mt-2 space-y-1 text-xs text-slate-300">
                {bleederList.slice(0, 3).map((b: any) => (
                  <p
                    key={b.sku}
                    className="flex justify-between rounded bg-slate-800/60 px-2.5 py-1.5"
                  >
                    <span className="font-mono">{b.sku}</span>
                    <span className={b.netProfit < 0 ? 'text-rose-400' : 'text-amber-300'}>
                      {b.marginPct}% margin ({b.netProfit})
                    </span>
                  </p>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              Upload a Date Range Transaction CSV to reveal true profit per SKU.
            </p>
          )}
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">
              2. Ad Spend Leak and Negative Keywords
            </h3>
            <span className="rounded bg-indigo-500/10 px-2 py-0.5 text-xs text-indigo-400">
              Ads Report
            </span>
          </div>
          {diagnostics.ads ? (
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-2xl font-bold text-rose-400">
                  {diagnostics.ads.totalWastedSpend?.toLocaleString()}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    wasted (0 orders)
                  </span>
                </p>
                {negativeList.length > 0 && (
                  <button
                    type="button"
                    onClick={copyNegativeKeywords}
                    className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                  >
                    {copiedKeywords ? 'Copied!' : 'Copy Negative Keywords'}
                  </button>
                )}
              </div>
              <div className="mt-2 space-y-1 text-xs text-slate-300">
                {negativeList.slice(0, 3).map((k: any, i: number) => (
                  <p
                    key={i}
                    className="flex justify-between rounded bg-slate-800/60 px-2.5 py-1.5"
                  >
                    <span className="truncate pr-2">{k.term}</span>
                    <strong className="font-normal text-rose-300">
                      {k.clicks} clicks - {k.spend}
                    </strong>
                  </p>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              Upload a Sponsored Products Search Term CSV to catch 0-order ad leaks.
            </p>
          )}
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">
              3. Stockout and Overstock Cash Radar
            </h3>
            <strong className="rounded bg-amber-500/10 px-2 py-0.5 text-xs font-normal text-amber-400">
              FBA Inventory
            </strong>
          </div>
          {diagnostics.inventory ? (
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex gap-4">
                <p className="font-medium text-rose-400">
                  {diagnostics.inventory.stockoutCount ?? 0} Stockout Risk(s)
                </p>
                <p className="font-medium text-amber-300">
                  {diagnostics.inventory.overstockCount ?? 0} Overstock Trap(s)
                </p>
              </div>
              <div className="mt-2 space-y-1 text-slate-300">
                {stockoutList.slice(0, 3).map((s: any) => (
                  <p
                    key={s.sku}
                    className="flex justify-between rounded bg-slate-800/60 px-2.5 py-1.5"
                  >
                    <code className="font-mono">{s.sku}</code>
                    <strong className="font-normal text-rose-300">
                      {s.daysOfCover}d cover (lead: {s.leadTime}d)
                    </strong>
                  </p>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              Upload an FBA Inventory CSV to predict stockouts before rank drops.
            </p>
          )}
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">
              4. Returns and Listing Health Shield
            </h3>
            <strong className="rounded bg-purple-500/10 px-2 py-0.5 text-xs font-normal text-purple-400">
              Returns / Quality
            </strong>
          </div>
          {diagnostics.returns || diagnostics.health ? (
            <div className="mt-3 space-y-2 text-xs text-slate-300">
              {diagnostics.health && (
                <p className="text-rose-400">
                  {diagnostics.health.suppressedCount ?? 0} Suppressed or Inactive Listing(s)
                </p>
              )}
              {returnList.slice(0, 3).map((r: any) => (
                <div
                  key={r.sku}
                  className="rounded bg-slate-800/60 px-2.5 py-1.5"
                >
                  <div className="flex justify-between font-medium">
                    <code className="font-mono">{r.sku}</code>
                    <strong className="font-normal text-amber-300">
                      {r.count} returns
                    </strong>
                  </div>
                  <p className="mt-0.5 truncate text-slate-400">
                    Reasons: {r.reasons?.join(', ') || 'N/A'}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              Upload a Customer Returns or Listing Quality CSV to spot defects early.
            </p>
          )}
        </article>
      </main>

      {skus.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <h3 className="text-sm font-semibold text-white">
            SKU Unit Cost (COGS) and Supplier Lead Time
          </h3>
          <p className="mb-3 text-xs text-slate-400">
            Enter your landed cost per unit and restock lead days below, then re-upload your Transaction or Inventory CSV for exact net margins.
          </p>
          <div className="space-y-2">
            {skus.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs"
              >
                <code className="min-w-[120px] font-mono text-slate-200">
                  {item.sku}
                </code>
                <label className="flex items-center gap-2 text-slate-400">
                  COGS:
                  <input
                    type="number"
                    value={item.cogs}
                    onChange={(e) =>
                      handleSkuFieldChange(item.id, 'cogs', e.target.value)
                    }
                    className="w-24 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-white"
                  />
                </label>
                <label className="flex items-center gap-2 text-slate-400">
                  Lead Days:
                  <input
                    type="number"
                    value={item.lead_time_days}
                    onChange={(e) =>
                      handleSkuFieldChange(
                        item.id,
                        'lead_time_days',
                        e.target.value
                      )
                    }
                    className="w-20 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-white"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => handleUpdateSku(item)}
                  disabled={savingSku === item.sku}
                  className="rounded bg-slate-800 px-3 py-1 text-indigo-400 hover:bg-slate-700"
                >
                  {savingSku === item.sku ? 'Saving...' : 'Save'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}