import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(req: Request) {
  try {
    // Optional security check for Vercel Cron
    const authHeader = req.headers.get('authorization');
    if (
      process.env.CRON_SECRET &&
      authHeader !== `Bearer ${process.env.CRON_SECRET}`
    ) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 1. Fetch store metrics from Supabase
    const { data: stores } = await supabase
      .from('store_integrations')
      .select('id, store_name, gross_sales, orders_count, slack_webhook_url')
      .limit(5);

    const store = stores?.[0];
    const storeName = store?.store_name || 'arkavio';
    const grossSales = Number(store?.gross_sales || 0);
    const ordersCount = Number(store?.orders_count || 0);

    // Fetch recent AI action savings
    let actionsQuery = supabase
      .from('ai_executed_actions')
      .select('estimated_savings');
    if (store?.id) {
      actionsQuery = actionsQuery.eq('store_id', store.id);
    }
    const { data: actions } = await actionsQuery
      .order('created_at', { ascending: false })
      .limit(10);

    const adSpendSaved = (actions || []).reduce(
      (sum, row) => sum + Number(row.estimated_savings || 0),
      0
    );

    // 2. Format the 3-bullet Morning Digest message
    const digestMessage = [
      `🌅 *CoFounder.ai Morning Digest (${storeName})*`,
      `• *Yesterday's Gross Sales:* ₹${grossSales.toLocaleString('en-IN')} (${ordersCount} orders)`,
      `• *Ad Spend Protected:* ₹${adSpendSaved.toLocaleString('en-IN')} blocked via Negative Keywords`,
      `• *Today's Focus:* Review low-stock SKUs & upload latest Ads Search Term report`,
      `👉 Open Command Center: https://vercel.app`,
    ].join('\n');

    const deliveryResults: Record<string, string> = {};

    // 3A. Send to Slack (if SLACK_WEBHOOK_URL is set in .env / Vercel)
    const slackWebhookUrl = store?.slack_webhook_url || process.env.SLACK_WEBHOOK_URL;
    if (slackWebhookUrl) {
      const slackRes = await fetch(slackWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: digestMessage }),
      });
      deliveryResults.slack = slackRes.ok ? 'sent' : `failed (${slackRes.status})`;
    }

    // 3B. Send to WhatsApp via Twilio (if Twilio env vars are set)
    if (
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_WHATSAPP_FROM &&
      process.env.FOUNDER_WHATSAPP_TO
    ) {
      const twilioUrl = `https://twilio.com{process.env.TWILIO_ACCOUNT_SID}/Messages.json`;
      const params = new URLSearchParams({
        From: `whatsapp:${process.env.TWILIO_WHATSAPP_FROM}`,
        To: `whatsapp:${process.env.FOUNDER_WHATSAPP_TO}`,
        Body: digestMessage,
      });

      const waRes = await fetch(twilioUrl, {
        method: 'POST',
        headers: {
          Authorization:
            'Basic ' +
            Buffer.from(
              `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
            ).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      deliveryResults.whatsapp = waRes.ok ? 'sent' : `failed (${waRes.status})`;
    }

    return NextResponse.json({
      success: true,
      preview: digestMessage,
      delivery: deliveryResults,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to run daily digest',
      },
      { status: 500 }
    );
  }
}