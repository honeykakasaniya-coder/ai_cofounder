'use client';

import React, { useState } from 'react';
import { X, ShieldAlert, CheckCircle2, Loader2, Zap, Download } from 'lucide-react';

export interface WastedSearchTerm {
  searchTerm: string;
  campaignName: string;
  adGroupName: string;
  wastedSpend: number;
  clicks: number;
}

interface ApproveNegativeKeywordsModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeId: string;
  candidates: WastedSearchTerm[];
  onBeforeExecute: () => Promise<boolean>;
  onExecuted?: (appliedCount: number, savedAmount: number) => void;
}

export default function ApproveNegativeKeywordsModal({
  isOpen,
  onClose,
  storeId,
  candidates,
  onBeforeExecute,
  onExecuted,
}: ApproveNegativeKeywordsModalProps) {
  const [selectedTerms, setSelectedTerms] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(candidates.map((c) => [c.searchTerm, true]))
  );
  const [executing, setExecuting] = useState(false);
  const [result, setResult] = useState<{
    appliedCount: number;
    estimatedSavings: number;
    status: string;
    bulkUploadCsv: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeList = candidates.filter((c) => selectedTerms[c.searchTerm] ?? true);
  const totalWasted = activeList.reduce((sum, c) => sum + c.wastedSpend, 0);

  const toggleTerm = (term: string) => {
    setSelectedTerms((prev) => ({ ...prev, [term]: !(prev[term] ?? true) }));
  };

  const downloadCsv = (csvContent: string) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `amazon-negative-keywords-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleApproveAndExecute = async () => {
    if (activeList.length === 0) return;
    setExecuting(true);
    setError(null);

    try {
      if (!(await onBeforeExecute())) return;
      const res = await fetch('/api/actions/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId,
          actionType: 'APPLY_NEGATIVE_KEYWORDS',
          keywords: activeList.map((item) => ({
            ...item,
            matchType: 'NEGATIVE_EXACT',
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Execution failed');

      setResult(data);
      if (onExecuted) onExecuted(data.appliedCount, data.estimatedSavings);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not execute negative keywords.'
      );
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-amber-500/10 p-2 text-amber-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold">Approve & Apply Negative Keywords</h3>
              <p className="text-xs text-zinc-400">
                Block 0-sale search terms leaking ad budget
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!result ? (
          <>
            <div className="mt-4 max-h-60 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950 divide-y divide-zinc-800/80">
              {candidates.map((item) => {
                const checked = selectedTerms[item.searchTerm] ?? true;
                return (
                  <label
                    key={item.searchTerm}
                    className="flex cursor-pointer items-center justify-between gap-3 p-3 hover:bg-zinc-900/60"
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTerm(item.searchTerm)}
                        className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500"
                      />
                      <div>
                        <p className="text-xs font-semibold text-zinc-100">
                          &ldquo;{item.searchTerm}&rdquo;
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {item.campaignName} • {item.clicks} clicks, 0 orders
                        </p>
                      </div>
                    </div>
                    <span className="rounded bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-red-400">
                      -₹{item.wastedSpend.toLocaleString('en-IN')}
                    </span>
                  </label>
                );
              })}
            </div>

            {error && (
              <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-400">
                {error}
              </p>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-zinc-800 pt-4">
              <div>
                <p className="text-[11px] text-zinc-400">Projected Spend Blocked</p>
                <p className="text-base font-bold text-emerald-400">
                  ₹{totalWasted.toLocaleString('en-IN')}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={executing || activeList.length === 0}
                  onClick={handleApproveAndExecute}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {executing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Zap className="h-4 w-4 fill-current" />
                  )}
                  <span>
                    {executing
                      ? 'Applying...'
                      : `Apply ${activeList.length} Negative Keyword${activeList.length === 1 ? '' : 's'}`}
                  </span>
                  {!executing && (
                    <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-100">
                      2 credits
                    </span>
                  )}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="mt-5 space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h4 className="text-base font-semibold text-white">
                {result.appliedCount} Negative Keyword(s) Approved!
              </h4>
              <p className="mt-1 text-xs text-zinc-400">
                Logged to your AI Action Audit Trail. Estimated wasted spend blocked:{' '}
                <span className="font-semibold text-emerald-400">
                  ₹{result.estimatedSavings.toLocaleString('en-IN')}
                </span>
                .
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => downloadCsv(result.bulkUploadCsv)}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
              >
                <Download className="h-4 w-4" />
                <span>Download Amazon Bulk Sheet (.CSV)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  onClose();
                }}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}