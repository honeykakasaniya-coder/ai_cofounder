'use client';

import React, { useState, useEffect } from 'react';
import { BellRing, Send, CheckCircle2, Loader2, Mail, Hash } from 'lucide-react';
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
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string>('');
  const [emailEnabled, setEmailEnabled] = useState<boolean>(true);
  const [webhookUrl, setWebhookUrl] = useState<string>('');
  const [slackChannel, setSlackChannel] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [testing, setTesting] = useState<boolean>(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    async function loadDigestSettings() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        setUserEmail(user.email || '');
      }

      if (!storeId && !user) return;

      const query = supabase
        .from('store_integrations')
        .select('slack_webhook_url, slack_channel_name, daily_email_enabled');

      const { data } = storeId
        ? await query.eq('store_id', storeId).maybeSingle()
        : await query.eq('user_id', user!.id).maybeSingle();

      if (data) {
        setWebhookUrl(data.slack_webhook_url || '');
        setSlackChannel(data.slack_channel_name || null);
        setEmailEnabled(data.daily_email_enabled !== false);
      }
    }

    loadDigestSettings();
  }, [storeId]);

  const handleToggleEmail = async () => {
    const nextState = !emailEnabled;
    setEmailEnabled(nextState);
    setSaving(true);
    setStatus(null);

    try {
      const targetFilter = storeId ? { store_id: storeId } : { user_id: userId };
      const { error } = await supabase
        .from('store_integrations')
        .update({
          daily_email_enabled: nextState,
          ...(userEmail ? { owner_email: userEmail } : {}),
        })
        .match(targetFilter);

      if (error) throw error;
      setStatus({
        type: 'success',
        text: nextState
          ? 'Daily 8:00 AM email digest enabled!'
          : 'Daily 8:00 AM email digest paused.',
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update email preference.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!webhookUrl.trim()) {
      setStatus({
        type: 'error',
        text: 'Click "Add to Slack" first to test Slack delivery.',
      });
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

  const slackClientId = process.env.NEXT_PUBLIC_SLACK_CLIENT_ID;
  const redirectUri =
    typeof window !== 'undefined'
      ? encodeURIComponent(`${window.location.origin}/api/integrations/slack/callback`)
      : '';
  const slackOAuthUrl =
    slackClientId && userId
      ? `https://slack.com{slackClientId}&scope=incoming-webhook&state=${userId}&redirect_uri=${redirectUri}`
      : '#';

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
              Daily net profit, Buy Box alerts &amp; protected ad spend sent automatically
            </p>
          </div>
        </div>

        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
          8:00 AM IST Active
        </span>
      </div>

      {/* Zero-Setup Email Toggle */}
      <div className="mt-4 flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Mail className="h-4 w-4 shrink-0 text-emerald-400" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-zinc-100">Auto Email Digest</p>
            <p className="truncate text-[11px] text-zinc-400">
              {userEmail || 'Delivers to your account email'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleToggleEmail}
          aria-pressed={emailEnabled}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
            emailEnabled ? 'bg-emerald-600' : 'bg-zinc-700'
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
              emailEnabled ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* 1-Click Slack OAuth + Test Alert */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <Hash className="h-4 w-4 shrink-0 text-indigo-400" />
          <div>
            <p className="text-xs font-medium text-zinc-100">Slack Channel Alerts</p>
            <p className="text-[11px] text-zinc-400">
              {slackChannel || webhookUrl
                ? `Connected${slackChannel ? ` to ${slackChannel}` : ''}`
                : 'Optional 1-click Slack connection'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={slackOAuthUrl}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              slackChannel || webhookUrl
                ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
            }`}
          >
            {slackChannel || webhookUrl ? 'Slack Connected ✓' : 'Add to Slack'}
          </a>

          {webhookUrl && (
            <button
              type="button"
              onClick={handleSendTest}
              disabled={testing}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Test Alert</span>
            </button>
          )}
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