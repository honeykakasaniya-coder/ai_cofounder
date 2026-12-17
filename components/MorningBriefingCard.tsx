'use client';

import React, { useState } from 'react';
import { Sparkles, Loader2, ChevronDown, ChevronUp } from 'lucide-react';

interface MorningBriefingCardProps {
  storeId: string;
  storeName?: string;
  onConsumeCredits: (cost: number, actionName: string) => Promise<boolean>;
}

export default function MorningBriefingCard({
  storeId,
  storeName = 'arkavio',
  onConsumeCredits,
}: MorningBriefingCardProps) {
  const [loading, setLoading] = useState(false);
  const [briefingText, setBriefingText] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLoadBriefing = async () => {
    if (briefingText) {
      setIsExpanded(!isExpanded);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      if (!(await onConsumeCredits(2, 'Daily Briefing'))) return;
      const res = await fetch('/api/cofounder/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId, storeName }),
      });
      const data = await res.json();
      if (data.script) {
        setBriefingText(data.script);
        setIsExpanded(true);
      } else throw new Error(data.error || 'Could not load briefing.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not load briefing.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mb-3 rounded-xl border border-indigo-500/30 bg-gradient-to-r from-indigo-950/60 via-zinc-900 to-zinc-900 p-3 text-zinc-100">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-400" />
          <span className="text-xs font-semibold text-indigo-200">Good morning!</span>
        </div>

        <button
          type="button"
          onClick={handleLoadBriefing}
          disabled={loading}
          className="flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>Loading...</span>
            </>
          ) : briefingText ? (
            <>
              <span>{isExpanded ? 'Hide Briefing' : 'Show Briefing'}</span>
              {isExpanded ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </>
          ) : (
            <>
              <span>Daily Briefing</span>
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium">
                2 credits
              </span>
            </>
          )}
        </button>
      </div>

      {briefingText && isExpanded && (
        <div className="mt-2.5 rounded-lg border border-zinc-800 bg-zinc-950/80 p-2.5 text-xs leading-relaxed text-zinc-300">
          {briefingText}
        </div>
      )}
      {errorMessage && (
        <p className="mt-2 text-[11px] text-rose-300">{errorMessage}</p>
      )}
    </div>
  );
}