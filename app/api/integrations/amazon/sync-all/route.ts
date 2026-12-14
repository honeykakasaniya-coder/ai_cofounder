import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  // Verify Vercel Cron Secret if configured
  const authHeader = request.headers.get('authorization');
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  // Fetch all connected Amazon stores with a saved refresh_token
  const { data: integrations, error } = await supabaseAdmin
    .from('store_integrations')
    .select('*')
    .eq('platform', 'amazon')
    .not('refresh_token', 'is', null);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!integrations || integrations.length === 0) {
    return NextResponse.json({
      synced: 0,
      message: 'No Amazon stores with refresh tokens found.',
    });
  }

  const results: Array<{ userId: string; status: string }> = [];
  const createdAfter = new Date(
    Date.now() - 7 * 24 * 60 * 60 * 1000
  ).toISOString();

  for (const row of integrations) {
    try {
      // 1. Exchange refresh_token for fresh LWA access_token
      const tokenRes = await fetch('https://api.amazon.com/auth/o2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: row.refresh_token,
          client_id: process.env.AMAZON_LWA_CLIENT_ID!,
          client_secret: process.env.AMAZON_LWA_CLIENT_SECRET!,
        }),
      });

      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || !tokenData.access_token) {
        results.push({ userId: row.user_id, status: 'token_error' });
        continue;
      }

      const accessToken = tokenData.access_token;
      const marketplaceId = row.marketplace_id || 'A21TJRUUN4KGV'; // Amazon India default
      const spEndpoint =
        row.sp_api_endpoint || 'https://sellingpartnerapi-eu.amazon.com';

      // 2. Fetch last 7 days Orders
      const ordersUrl = `${spEndpoint}/orders/v0/orders?MarketplaceIds=${marketplaceId}&CreatedAfter=${encodeURIComponent(
        createdAfter
      )}`;
      const ordersRes = await fetch(ordersUrl, {
        headers: {
          'x-amz-access-token': accessToken,
          'Content-Type': 'application/json',
        },
      });

      if (!ordersRes.ok) {
        results.push({ userId: row.user_id, status: `sp_api_${ordersRes.status}` });
        continue;
      }

      const ordersJson = await ordersRes.json();
      const ordersList = ordersJson?.payload?.Orders || [];

      let grossSales = 0;
      for (const order of ordersList) {
        if (order.OrderStatus !== 'Canceled' && order.OrderTotal?.Amount) {
          grossSales += parseFloat(order.OrderTotal.Amount) || 0;
        }
      }

      // 3. Update Supabase store_integrations automatically
      await supabaseAdmin
        .from('store_integrations')
        .update({
          is_connected: true,
          gross_sales: Math.round(grossSales * 100) / 100,
          orders_count: ordersList.length,
          last_synced_at: new Date().toISOString(),
        })
        .eq('id', row.id);

      results.push({ userId: row.user_id, status: 'synced' });
    } catch {
      results.push({ userId: row.user_id, status: 'exception' });
    }
  }

  return NextResponse.json({
    synced: results.filter((r) => r.status === 'synced').length,
    details: results,
  });
}