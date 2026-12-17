'use client';

import React, { useState, useEffect } from 'react';
import { BellRing, Send, CheckCircle2, Loader2, ExternalLink } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface DigestAlertsCardProps {
  storeId: string;
  storeName?: string;
}

export default function DigestAlertsCard({
  storeId,
  storeName = 'arkavio',
}: DigestAlertsCardProps) {
  const [webhookUrl, setWebhookUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    async function loadWebhook() {
      if (!storeId) return;
      const { data } = await supabase
        .from('store_integrations')
        .select('slack_webhook_url')
        .eq('store_id', storeId)
        .maybeSingle();
      if (data?.slack_webhook_url) {
        setWebhookUrl(data.slack_webhook_url);
      }
    }
    loadWebhook();
  }, [storeId]);

  const handleSave = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const { error } = await supabase
        .from('store_integrations')
        .update({ slack_webhook_url: webhookUrl.trim() })
        .eq('store_id', storeId);

      if (error) throw error;
      setStatus({ type: 'success', text: 'Daily 8:00 AM Slack digest saved!' });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save webhook.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!webhookUrl.trim()) {
      setStatus({ type: 'error', text: 'Paste a Slack Webhook URL first.' });
      return;
    }
    setTesting(true);
    setStatus(null);
    try {
      const res = await fetch('/api/cron/daily-digest/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl: webhookUrl.trim(), storeName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send test alert');
      setStatus({ type: 'success', text: 'Test digest sent! Check your Slack channel.' });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not reach Slack.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-5 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-400">
            <BellRing className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Automated 8:00 AM Profit Digest</h3>
            <p className="text-xs text-zinc-400">
              Push daily net profit, stockout risks & wasted ad spend straight to Slack
            </p>
          </div>
        </div>

        <a
          href="https://slack.com"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
        >
          <span>Get Slack Webhook</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <input
          type="url"
          placeholder="https://slack.com..."
          value={webhookUrl}
          onChange={(e) => setWebhookUrl(e.target.value)}
          className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>

          <button
            type="button"
            onClick={handleSendTest}
            disabled={testing}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>Test Alert</span>
          </button>
        </div>
      </div>

      {status && (
        <div
          className={`mt-3 flex items-center gap-2 rounded-lg p-2.5 text-xs ${
            status.type === 'success'
              ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
              : 'border border-red-500/30 bg-red-500/10 text-red-400'
          }`}
        >
          {status.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{status.text}</span>
        </div>
      )}
    </div>
  );
}