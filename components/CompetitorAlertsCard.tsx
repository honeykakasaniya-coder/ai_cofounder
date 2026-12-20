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

interface CatalogProduct {
  asin: string;
  sku: string;
  title?: string;
  price: number;
  buy_box_price?: number;
  is_winning_buy_box?: boolean;
}

interface CompetitorAlertsCardProps {
  storeId: string;
  onTrackAsin: () => Promise<boolean>;
}

function extractAsin(input: string): string {
  const match = input.match(/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
  return match ? match[1].toUpperCase() : input.trim().toUpperCase();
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
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>([]);
  const [showCustomForm, setShowCustomForm] = useState(false);

  const loadCatalogProducts = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return [];

    const [{ data: skuRows }, { data: diagnosticRows }] = await Promise.all([
      supabase
        .from('sku_master')
        .select('asin, sku, title, price, buy_box_price, is_winning_buy_box')
        .eq('user_id', session.user.id),
      supabase
        .from('store_diagnostics')
        .select('summary_json')
        .eq('user_id', session.user.id),
    ]);

    const products = new Map<string, CatalogProduct>();

    (skuRows ?? []).forEach((row) => {
      const asin = typeof row.asin === 'string' ? row.asin.trim().toUpperCase() : '';
      const sku = typeof row.sku === 'string' ? row.sku.trim() : '';
      if (!asin && !sku) return;
      const key = asin ? `asin:${asin}` : `sku:${sku}`;
      products.set(key, {
        asin,
        sku,
        title: typeof row.title === 'string' ? row.title : undefined,
        price: Number(row.price || 0),
        buy_box_price: Number(row.buy_box_price || 0),
        is_winning_buy_box: row.is_winning_buy_box !== false,
      });
    });

    (diagnosticRows ?? []).forEach((row) => {
      const summary = row.summary_json;
      if (!summary || typeof summary !== 'object') return;

      const bleederSkus = (summary as { bleederSkus?: unknown }).bleederSkus;
      if (!Array.isArray(bleederSkus)) return;

      bleederSkus.forEach((entry) => {
        if (!entry || typeof entry !== 'object') return;
        const item = entry as Record<string, unknown>;
        const asin =
          typeof item.asin === 'string'
            ? item.asin.trim()
            : typeof item.ASIN === 'string'
              ? item.ASIN.trim()
              : '';
        const sku =
          typeof item.sku === 'string'
            ? item.sku.trim()
            : typeof item.SKU === 'string'
              ? item.SKU.trim()
              : '';
        if (!asin && !sku) return;

        const rawPrice = item.price ?? item.sellingPrice;
        const parsedPrice =
          typeof rawPrice === 'number'
            ? rawPrice
            : typeof rawPrice === 'string'
              ? parseFloat(rawPrice)
              : 0;
        const price = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : 0;
        const key = asin ? `asin:${asin.toUpperCase()}` : `sku:${sku}`;
        const skuKey = sku ? `sku:${sku}` : '';
        const existing =
          (skuKey ? products.get(skuKey) : undefined) ??
          (asin ? products.get(key) : undefined);
        if (existing) {
          const merged = {
            ...existing,
            asin: existing.asin || asin.toUpperCase(),
            sku: existing.sku || sku,
            price: price || existing.price,
          };
          if (skuKey) products.delete(skuKey);
          if (asin) products.delete(key);
          products.set(asin ? key : skuKey, merged);
        } else {
          products.set(key, { asin: asin.toUpperCase(), sku, price, is_winning_buy_box: true });
        }
      });
    });

    return Array.from(products.values());
  }, []);

  useEffect(() => {
    let active = true;
    void loadCatalogProducts().then((catalog) => {
      if (!active) return;
      setCatalogProducts(catalog);
      if (catalog.length > 0) {
        const first = catalog[0];
        setMyAsin(first.asin || first.sku);
        setMyPrice(first.price > 0 ? String(first.price) : '');
      }
    });
    return () => {
      active = false;
    };
  }, [loadCatalogProducts]);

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
    const cleanedMyAsin = extractAsin(myAsin);
    const cleanedCompAsin = extractAsin(compAsin);
    if (!cleanedMyAsin || !cleanedCompAsin) return;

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

    const parsedMine = parseFloat(myPrice || '0');
    const parsedTheirs = parseFloat(compPrice || '0');
    const mine = Number.isFinite(parsedMine) ? parsedMine : 0;
    const theirs = Number.isFinite(parsedTheirs) ? parsedTheirs : 0;

    let alertStatus = 'ok';
    let alertMessage = 'Pricing & Buy Box stable.';
    if (theirs === 0) {
      alertStatus = 'ok';
      alertMessage = 'Monitoring active — rival price will update on next daily sync.';
    } else if (mine > 0 && theirs < mine * 0.9) {
      const pct = Math.round(((mine - theirs) / mine) * 100);
      alertStatus = 'price_drop';
      alertMessage = `Competitor (${cleanedCompAsin}) is ${pct}% cheaper (₹${theirs} vs ₹${mine}) — Consider a limited-time coupon.`;
    }

    const { error } = await supabase.from('tracked_asins').insert({
      store_id: storeId,
      my_asin: cleanedMyAsin,
      competitor_asin: cleanedCompAsin,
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

    setCompAsin('');
    setCompPrice('');
    setShowCustomForm(false);
    if (catalogProducts.length === 0) {
      setMyAsin('');
      setMyPrice('');
    }
    await loadTrackedAsins();
    setAdding(false);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('tracked_asins').delete().eq('id', id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  // Show undercut Buy Box SKUs first
  const sortedCatalog = [...catalogProducts].sort(
    (a, b) => Number(a.is_winning_buy_box !== false) - Number(b.is_winning_buy_box !== false)
  );

  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-5 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-purple-500/10 p-2 text-purple-400">
            <Eye className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">Competitor Price &amp; Buy Box Radar</h3>
              <span className="rounded-full bg-purple-500/10 px-2 py-0.5 text-[10px] font-medium text-purple-300">
                Auto-Detected
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Automatically monitors Buy Box ownership &amp; &gt;10% competitor price drops
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCustomForm(!showCustomForm)}
          className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{showCustomForm ? 'Close' : 'Track Custom Rival'}</span>
        </button>
      </div>

      {/* Collapsible Custom ASIN / URL Pair Form */}
      {showCustomForm && (
        <form onSubmit={handleAddAsin} className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 sm:grid-cols-5">
          {catalogProducts.length > 0 ? (
            <select
              value={myAsin}
              onChange={(e) => {
                const selected = catalogProducts.find(
                  (product) =>
                    (product.asin || product.sku) === e.target.value,
                );
                if (!selected) return;
                setMyAsin(selected.asin || selected.sku);
                if (selected.price > 0) setMyPrice(String(selected.price));
              }}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-purple-500 focus:outline-none"
            >
              {catalogProducts.map((product) => (
                <option
                  key={product.asin ? `asin:${product.asin}` : `sku:${product.sku}`}
                  value={product.asin || product.sku}
                >
                  {product.asin
                    ? `${product.asin}${product.sku ? ` — ${product.sku}` : ''}`
                    : product.sku}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              placeholder="Your ASIN or URL"
              value={myAsin}
              onChange={(e) => setMyAsin(e.target.value)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-purple-500 focus:outline-none"
            />
          )}
          <input
            type="text"
            placeholder="Rival ASIN or Amazon URL"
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
            placeholder="Rival Price (Optional)"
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
      )}
      {addError && (
        <p className="mt-2 text-xs text-rose-300">{addError}</p>
      )}

      {/* Auto-Detected Catalog Buy Box Radar + Custom Tracked ASINs */}
      <div className="mt-4 space-y-2">
        {sortedCatalog.slice(0, 5).map((product) => {
          const winning = product.is_winning_buy_box !== false;
          const bbPrice = Number(product.buy_box_price || 0);
          const diff = product.price > 0 && bbPrice > 0 ? Math.round(product.price - bbPrice) : 0;

          return (
            <div
              key={product.asin ? `auto:${product.asin}` : `auto:${product.sku}`}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs ${
                winning
                  ? 'border-zinc-800 bg-zinc-950/70'
                  : 'border-rose-500/30 bg-rose-500/5'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {winning ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-zinc-200">
                    <span className="truncate">{product.title || product.sku || product.asin}</span>
                    {product.asin && (
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        {product.asin}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {product.price > 0 ? `Your Price: ₹${product.price.toLocaleString('en-IN')}` : 'Price synced'}
                    {bbPrice > 0 ? ` • Buy Box: ₹${bbPrice.toLocaleString('en-IN')}` : ''}
                  </p>
                </div>
              </div>

              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  winning
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'bg-rose-500/10 text-rose-400'
                }`}
              >
                {winning ? 'Winning Buy Box' : diff > 0 ? `Undercut by ₹${diff}` : 'Buy Box Lost'}
              </span>
            </div>
          );
        })}

        {items.map((item) => {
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
                      ₹{item.my_price} vs {item.competitor_price > 0 ? `₹${item.competitor_price}` : 'Pending Sync'}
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
        })}

        {sortedCatalog.length === 0 && items.length === 0 && (
          <p className="rounded-lg border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-500">
            Upload your Amazon CSV report to automatically scan Buy Box winners, or click &ldquo;+ Track Custom Rival&rdquo; above.
          </p>
        )}
      </div>
    </div>
  );
}