import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const spapiOauthCode = searchParams.get('spapi_oauth_code');
  const stateParam = searchParams.get('state');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  if (!spapiOauthCode) {
    return NextResponse.redirect(`${appUrl}/dashboard?error=missing_amazon_code`);
  }

  // Extract userId and storeId from state
  let userId = '';
  let storeId = null;
  if (stateParam) {
    try {
      const parsed = JSON.parse(decodeURIComponent(stateParam));
      userId = parsed.userId || '';
      storeId = parsed.storeId || null;
    } catch (e) {
      console.error('Failed to parse state:', e);
    }
  }

  // Exchange authorization code for refresh_token
  const tokenRes = await fetch('https://amazon.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: spapiOauthCode,
      client_id: process.env.AMAZON_LWA_CLIENT_ID!,
      client_secret: process.env.AMAZON_LWA_CLIENT_SECRET!,
    }),
  });

  const tokenData = await tokenRes.json();

  if (!tokenData.refresh_token) {
    return NextResponse.redirect(`${appUrl}/dashboard?error=amazon_token_failed`);
  }

  // Use Service Role Key so database write succeeds without browser cookies
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  if (userId) {
    await supabase.from('store_integrations').upsert({
      user_id: userId,
      store_id: storeId,
      platform: 'amazon',
      refresh_token: tokenData.refresh_token,
      status: 'connected',
      is_connected: true,
      sync_mode: 'oauth',
      updated_at: new Date().toISOString(),
    });
  }

  return NextResponse.redirect(`${appUrl}/dashboard?connected=amazon`);
}