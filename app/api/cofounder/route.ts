import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function getAmazonAccessToken(refreshToken: string) {
  const res = await fetch('https://amazon.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: process.env.AMAZON_LWA_CLIENT_ID!,
      client_secret: process.env.AMAZON_LWA_CLIENT_SECRET!,
    }),
  });

  if (!res.ok) {
    throw new Error(`LWA Token Error: ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token as string;
}

export async function POST(request: Request) {
  try {
    const { storeId } = await request.json();

    // 1. Fetch store connection & refresh token from Supabase
    const { data: store, error: storeError } = await supabaseAdmin
      .from('stores')
      .select('*')
      .eq('id', storeId)
      .single();

    if (storeError || !store?.amazon_refresh_token) {
      return NextResponse.json(
        { error: 'Amazon refresh token not found. Please reconnect your Amazon store.' },
        { status: 400 }
      );
    }

    // 2. Exchange refresh token for a live SP-API access token
    const accessToken = await getAmazonAccessToken(store.amazon_refresh_token);

    // 3. Fetch orders from the last 7 days (EU/India SP-API endpoint & IN Marketplace ID)
    const createdAfter = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const marketplaceId = process.env.AMAZON_MARKETPLACE_ID || 'A21TJRUUN4KGV'; // India Marketplace
    const spApiBase = process.env.AMAZON_SP_API_URL || 'https://amazon.com';

    const ordersRes = await fetch(
      `${spApiBase}/orders/v0/orders?MarketplaceIds=${marketplaceId}&CreatedAfter=${encodeURIComponent(createdAfter)}`,
      {
        headers: {
          'x-amz-access-token': accessToken,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!ordersRes.ok) {
      throw new Error(`SP-API Orders Error: ${await ordersRes.text()}`);
    }

    const ordersData = await ordersRes.json();
    const orders = ordersData?.payload?.Orders || [];

    // 4. Calculate total orders and gross sales
    const totalOrders = orders.length;
    const grossSales = orders.reduce((sum: number, order: any) => {
      const amount = parseFloat(order?.OrderTotal?.Amount || '0');
      return sum + (isNaN(amount) ? 0 : amount);
    }, 0);

    // 5. Save metrics back to Supabase
    await supabaseAdmin
      .from('stores')
      .update({
        gross_sales: grossSales,
        total_orders: totalOrders,
        last_synced_at: new Date().toISOString(),
      })
      .eq('id', storeId);

    return NextResponse.json({
      success: true,
      metrics: {
        grossSales,
        totalOrders,
      },
    });
  } catch (error: any) {
    console.error('Amazon Sync Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to sync Amazon store data' },
      { status: 500 }
    );
  }
}