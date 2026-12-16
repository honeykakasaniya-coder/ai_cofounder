'use client';

import React, { useState } from 'react';
import { X, Upload, CheckCircle2, Loader2 } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface CogsUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeId: string;
  onSuccess?: () => void;
}

export default function CogsUploadModal({
  isOpen,
  onClose,
  storeId,
  onSuccess,
}: CogsUploadModalProps) {
  const [mode, setMode] = useState<'single' | 'csv'>('single');
  const [sku, setSku] = useState('');
  const [cogs, setCogs] = useState('');
  const [leadTime, setLeadTime] = useState('14');
  const [csvText, setCsvText] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!isOpen) return null;

 

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const rowsToUpsert: { store_id: string; sku: string; cogs: number; lead_time_days: number }[] = [];

      if (mode === 'single') {
        if (!sku.trim() || !cogs) throw new Error('Please enter both SKU and COGS.');
        rowsToUpsert.push({
          store_id: storeId,
          sku: sku.trim(),
          cogs: parseFloat(cogs),
          lead_time_days: parseInt(leadTime || '14', 10),
        });
      } else {
        const lines = csvText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);

        for (const line of lines) {
          if (line.toLowerCase().startsWith('sku,')) continue; // skip header
          const [rawSku, rawCogs, rawLead] = line.split(',');
          if (rawSku && rawCogs) {
            rowsToUpsert.push({
              store_id: storeId,
              sku: rawSku.trim(),
              cogs: parseFloat(rawCogs.trim()),
              lead_time_days: parseInt((rawLead || '14').trim(), 10),
            });
          }
        }
        if (rowsToUpsert.length === 0) throw new Error('No valid rows found. Format: SKU, COGS, LeadTimeDays');
      }

      const { error } = await supabase
        .from('sku_settings')
        .upsert(rowsToUpsert, { onConflict: 'store_id,sku' });

      if (error) throw error;

      setMessage({ type: 'success', text: `Saved ${rowsToUpsert.length} SKU(s) successfully!` });
      setSku('');
      setCogs('');
      setCsvText('');
      if (onSuccess) onSuccess();
      setTimeout(() => {
        onClose();
        setMessage(null);
      }, 1200);
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Failed to save SKU settings.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <h3 className="text-lg font-semibold">Upload SKU COGS & Lead Times</h3>
            <p className="text-xs text-zinc-400">Unlock True Net Profit & Stockout Radar calculations</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Toggle */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-zinc-950 p-1">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              mode === 'single' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Quick Single SKU
          </button>
          <button
            type="button"
            onClick={() => setMode('csv')}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              mode === 'csv' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Bulk Paste CSV
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          {mode === 'single' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-zinc-400">Amazon SKU</label>
                <input
                  type="text"
                  placeholder="e.g. ARK-BOTTLE-01"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400">Unit COGS (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="240.00"
                    value={cogs}
                    onChange={(e) => setCogs(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400">Lead Time (Days)</label>
                  <input
                    type="number"
                    placeholder="14"
                    value={leadTime}
                    onChange={(e) => setLeadTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-medium text-zinc-400">
                Paste CSV rows (<code className="text-emerald-400">SKU, COGS, LeadDays</code>)
              </label>
              <textarea
                rows={5}
                placeholder={`ARK-SKU-01, 250, 15\nARK-SKU-02, 410, 21`}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          {message && (
            <div
              className={`flex items-center gap-2 rounded-lg p-3 text-xs ${
                message.type === 'success'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  : 'bg-red-500/10 text-red-400 border border-red-500/30'
              }`}
            >
              {message.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span>{message.text}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Save to Store
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}