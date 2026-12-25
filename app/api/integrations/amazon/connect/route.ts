import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const region = searchParams.get('region') || 'IN';
  const storeId = searchParams.get('storeId') || '';
  const userId = searchParams.get('userId') || '';

  const appId = process.env.AMAZON_APP_ID;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const redirectUri = new URL(
    '/api/integrations/amazon/callback',
    baseUrl
  ).toString();

  if (!appId) {
    return NextResponse.json(
      { error: 'Missing AMAZON_APP_ID environment variable' },
      { status: 500 }
    );
  }

  // Amazon Seller Central Authorization URL (India / EU / NA)
 const sellerCentralHosts: Record<string, string> = {
    IN: 'https://sellercentral.amazon.in',
    NA: 'https://sellercentral.amazon.com',
    EU: 'https://amazon.com',
  };

  const host = sellerCentralHosts[region.toUpperCase()] || sellerCentralHosts.IN;
  const state = JSON.stringify({ userId, storeId, region });

  const authUrl = new URL(`${host}/apps/authorize/consent`);
  authUrl.searchParams.set('application_id', appId);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('version', 'beta'); // Remove if your app is published in production
  console.info('Amazon SP-API authorization redirect_uri:', redirectUri);

  return NextResponse.redirect(authUrl.toString());
}