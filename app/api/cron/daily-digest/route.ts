import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

export async function GET(req: Request) {
  try {
    // Keep your existing CRON_SECRET security check
    const authHeader = req.headers.get('authorization');
    if (
      process.env.CRON_SECRET &&
      authHeader !== `Bearer ${process.env.CRON_SECRET}`
    ) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 1. Fetch all connected stores from Supabase
    const { data: stores, error } = await supabase
      .from('store_integrations')
      .select('id, user_id, store_name, gross_sales, orders_count, slack_webhook_url, daily_email_enabled, owner_email');

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const activeStores = stores && stores.length > 0 ? stores : [null];
    const allResults: Array<Record<string, unknown>> = [];

    for (const store of activeStores) {
      const storeName = store?.store_name || 'arkavio';
      const grossSales = Number(store?.gross_sales || 0);
      const ordersCount = Number(store?.orders_count || 0);

      // Keep your existing AI action savings calculation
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

      // Check for Buy Box losses on this store's SKUs
      let buyBoxLine = `• *Today's Focus:* Review low-stock SKUs & upload latest Ads Search Term report`;
      if (store?.user_id) {
        const { data: lostBuyBox } = await supabase
          .from('sku_master')
          .select('title, asin, price, buy_box_price')
          .eq('user_id', store.user_id)
          .eq('is_winning_buy_box', false)
          .limit(2);

        if (lostBuyBox && lostBuyBox.length > 0) {
          const topLoss = lostBuyBox[0];
          buyBoxLine = `• *Buy Box Alert:* ${topLoss.title || topLoss.asin} is at ₹${topLoss.price} vs Buy Box ₹${topLoss.buy_box_price}`;
        }
      }

      // 2. Keep your exact Morning Digest message format
      const digestMessage = [
        `🌅 *CoFounder.ai Morning Digest (${storeName})*`,
        `• *Yesterday's Gross Sales:* ₹${grossSales.toLocaleString('en-IN')} (${ordersCount} orders)`,
        `• *Ad Spend Protected:* ₹${adSpendSaved.toLocaleString('en-IN')} blocked via Negative Keywords`,
        buyBoxLine,
        `👉 Open Command Center: https://vercel.app`,
      ].join('\n');

      const deliveryResults: Record<string, string> = {};

      // 3A. Send to Slack (works automatically with 1-Click OAuth slack_webhook_url or fallback env var)
      const slackWebhookUrl = store?.slack_webhook_url || process.env.SLACK_WEBHOOK_URL;
      if (slackWebhookUrl) {
        const slackRes = await fetch(slackWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: digestMessage }),
        });
        deliveryResults.slack = slackRes.ok ? 'sent' : `failed (${slackRes.status})`;
      }

      // 3B. Send Zero-Setup 8:00 AM Email via Resend (enabled by default unless user toggles off)
      let recipientEmail = store?.owner_email;
      if (!recipientEmail && store?.user_id) {
        const { data: userData } = await supabase.auth.admin.getUserById(store.user_id);
        recipientEmail = userData?.user?.email;
      }

      if (resend && store?.daily_email_enabled !== false && recipientEmail) {
        const { error: emailErr } = await resend.emails.send({
          from: 'Cofounder.ai <onboarding@resend.dev>',
          to: recipientEmail,
          subject: `🌅 CoFounder.ai Morning Digest (${storeName})`,
          text: digestMessage.replace(/\*/g, ''),
        });
        deliveryResults.email = emailErr ? `failed (${emailErr.message})` : 'sent';
      }

      // 3C. Keep your existing Twilio WhatsApp delivery intact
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

      allResults.push({
        store: storeName,
        preview: digestMessage,
        delivery: deliveryResults,
      });
    }

    return NextResponse.json({
      success: true,
      results: allResults,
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