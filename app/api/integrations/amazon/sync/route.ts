import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface AmazonOrder {
  OrderTotal?: { Amount?: string };
}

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
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace('Bearer ', '').trim();

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    const requestBody: unknown = await request.json();
    const storeId =
      typeof requestBody === 'object' &&
      requestBody !== null &&
      'storeId' in requestBody &&
      typeof requestBody.storeId === 'string'
        ? requestBody.storeId
        : null;
    if (!storeId) {
      return NextResponse.json({ error: 'Store ID is required.' }, { status: 400 });
    }

    const { data: integration, error: intError } = await supabaseAdmin
      .from('store_integrations')
      .select('*')
      .eq('user_id', user.id)
      .eq('store_id', storeId)
      .eq('platform', 'amazon')
      .single();

    const refreshToken =
      integration?.refresh_token || integration?.amazon_refresh_token;

    if (intError || !refreshToken) {
      return NextResponse.json(
        { error: 'Amazon refresh token not found in store_integrations.' },
        { status: 400 }
      );
    }

    const accessToken = await getAmazonAccessToken(refreshToken);

    const createdAfter = new Date(
      Date.now() - 7 * 24 * 60 * 60 * 1000
    ).toISOString();
    const marketplaceId =
      process.env.AMAZON_MARKETPLACE_ID || 'A21TJRUUN4KGV';
    const spApiBase =
      process.env.AMAZON_SP_API_URL ||
      'https://amazon.com';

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

    const ordersData = (await ordersRes.json()) as {
      payload?: { Orders?: AmazonOrder[] };
    };
    const orders = ordersData.payload?.Orders ?? [];

    const ordersCount = orders.length;
    const grossSales = orders.reduce((sum, order) => {
      const amount = parseFloat(order.OrderTotal?.Amount ?? '0');
      return sum + (isNaN(amount) ? 0 : amount);
    }, 0);

    await supabaseAdmin
      .from('store_integrations')
      .update({
        is_connected: true,
        gross_sales: grossSales,
        orders_count: ordersCount,
        last_synced_at: new Date().toISOString(),
      })
      .eq('id', integration.id);

    return NextResponse.json({
      success: true,
      gross_sales: grossSales,
      orders_count: ordersCount,
    });
  } catch (error) {
    console.error('Amazon Sync Error:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to sync Amazon store data',
      },
      { status: 500 }
    );
  }
}