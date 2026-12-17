'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Eye, Plus, AlertTriangle, CheckCircle2, TrendingUp, Loader2, Trash2 } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface TrackedAsin {
  id: string;
  my_asin: string;
  competitor_asin: string;
  my_price: number;
  competitor_price: number;
  competitor_in_stock: boolean;
  alert_status: string;
  alert_message: string | null;
}

interface CompetitorAlertsCardProps {
  storeId: string;
  onTrackAsin: () => Promise<boolean>;
}

export default function CompetitorAlertsCard({
  storeId,
  onTrackAsin,
}: CompetitorAlertsCardProps) {
  const [items, setItems] = useState<TrackedAsin[]>([]);
  const [myAsin, setMyAsin] = useState('');
  const [compAsin, setCompAsin] = useState('');
  const [myPrice, setMyPrice] = useState('');
  const [compPrice, setCompPrice] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const fetchTrackedAsins = useCallback(async () => {
    if (!storeId) return [];
    const { data } = await supabase
      .from('tracked_asins')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });
    return (data ?? []) as TrackedAsin[];
  }, [storeId]);

  useEffect(() => {
    let active = true;
    void fetchTrackedAsins().then((trackedAsins) => {
      if (active) setItems(trackedAsins);
    });
    return () => {
      active = false;
    };
  }, [fetchTrackedAsins]);

  const loadTrackedAsins = async () => {
    setItems(await fetchTrackedAsins());
  };

  const handleAddAsin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myAsin.trim() || !compAsin.trim()) return;
    setAdding(true);
    setAddError(null);

    try {
      if (!(await onTrackAsin())) {
        setAdding(false);
        return;
      }
    } catch (error) {
      setAddError(
        error instanceof Error ? error.message : 'Could not track this ASIN.',
      );
      setAdding(false);
      return;
    }

    const mine = parseFloat(myPrice || '0');
    const theirs = parseFloat(compPrice || '0');

    let alertStatus = 'ok';
    let alertMessage = 'Pricing & Buy Box stable.';
    if (theirs > 0 && mine > 0 && theirs < mine * 0.9) {
      const pct = Math.round(((mine - theirs) / mine) * 100);
      alertStatus = 'price_drop';
      alertMessage = `Competitor (${compAsin.trim().toUpperCase()}) is ${pct}% cheaper (₹${theirs} vs ₹${mine}) — Consider a limited-time coupon.`;
    }

    const { error } = await supabase.from('tracked_asins').insert({
      store_id: storeId,
      my_asin: myAsin.trim().toUpperCase(),
      competitor_asin: compAsin.trim().toUpperCase(),
      my_price: mine,
      competitor_price: theirs,
      competitor_in_stock: true,
      alert_status: alertStatus,
      alert_message: alertMessage,
    });
    if (error) {
      setAddError(error.message);
      setAdding(false);
      return;
    }

    setMyAsin('');
    setCompAsin('');
    setMyPrice('');
    setCompPrice('');
    await loadTrackedAsins();
    setAdding(false);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('tracked_asins').delete().eq('id', id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-5 text-zinc-100">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-purple-500/10 p-2 text-purple-400">
            <Eye className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Competitor Price & Buy Box Radar</h3>
            <p className="text-xs text-zinc-400">
              Monitor rival ASINs for &gt;10% price drops, stockouts & listing hijacks
            </p>
          </div>
        </div>
      </div>

      {/* Add ASIN Pair Form */}
      <form onSubmit={handleAddAsin} className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <input
          type="text"
          placeholder="Your ASIN (B0...)"
          value={myAsin}
          onChange={(e) => setMyAsin(e.target.value)}
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-purple-500 focus:outline-none"
        />
        <input
          type="text"
          placeholder="Rival ASIN (B0...)"
          value={compAsin}
          onChange={(e) => setCompAsin(e.target.value)}
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-purple-500 focus:outline-none"
        />
        <input
          type="number"
          placeholder="Your Price (₹)"
          value={myPrice}
          onChange={(e) => setMyPrice(e.target.value)}
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-purple-500 focus:outline-none"
        />
        <input
          type="number"
          placeholder="Rival Price (₹)"
          value={compPrice}
          onChange={(e) => setCompPrice(e.target.value)}
          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-purple-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={adding}
          className="col-span-2 flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-purple-600 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-500 disabled:opacity-50 sm:col-span-1"
        >
          {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          <span>Track ASIN</span>
          <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-purple-100">
            3 credits
          </span>
        </button>
      </form>
      {addError && (
        <p className="mt-2 text-xs text-rose-300">{addError}</p>
      )}

      {/* Tracked ASINs List */}
      <div className="mt-4 space-y-2">
        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-500">
            No competitor ASINs tracked yet. Add your ASIN and a rival ASIN above to start monitoring.
          </p>
        ) : (
          items.map((item) => {
            const isAlert = item.alert_status !== 'ok';
            return (
              <div
                key={item.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs ${
                  isAlert
                    ? 'border-amber-500/30 bg-amber-500/5'
                    : 'border-zinc-800 bg-zinc-950/70'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {item.alert_status === 'out_of_stock' ? (
                    <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : isAlert ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  )}
                  <div>
                    <div className="flex items-center gap-2 font-semibold text-zinc-200">
                      <span>{item.my_asin}</span>
                      <span className="text-zinc-500">vs</span>
                      <span className="text-purple-300">{item.competitor_asin}</span>
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                        ₹{item.my_price} vs ₹{item.competitor_price}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      {item.alert_message || 'Monitoring active'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                  title="Remove ASIN"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}