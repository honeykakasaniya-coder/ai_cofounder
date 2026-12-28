import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { SUBSCRIPTION_PLAN_PRICES } from '@/lib/subscriptions';

type Plan = 'growth' | 'scale';
type Currency = 'INR' | 'USD';

const PLAN_DETAILS: Record<
  Plan,
  { label: string; prices: Record<Currency, number> }
> = {
  growth: { label: 'Growth', prices: SUBSCRIPTION_PLAN_PRICES.growth },
  scale: { label: 'Scale', prices: SUBSCRIPTION_PLAN_PRICES.scale },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function providerResponse(response: Response) {
  const body: unknown = await response.json();
  if (!response.ok) {
    const message =
      isRecord(body) && isRecord(body.error) && typeof body.error.description === 'string'
        ? body.error.description
        : isRecord(body) && typeof body.message === 'string'
          ? body.message
          : `Payment provider returned HTTP ${response.status}.`;
    throw new Error(message);
  }
  if (!isRecord(body)) throw new Error('Invalid response from payment provider.');
  return body;
}

async function createRazorpayCheckout(
  plan: Plan,
  userId: string,
) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error('Razorpay credentials are not configured.');
  }
  const authorization = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
  const details = PLAN_DETAILS[plan];
  const trialStart = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;

  const planResponse = await providerResponse(
    await fetch('https://api.razorpay.com/v1/plans', {
      method: 'POST',
      headers: {
        Authorization: authorization,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        period: 'monthly',
        interval: 1,
        item: {
          name: `${details.label} monthly subscription`,
          amount: details.prices.INR * 100,
          currency: 'INR',
          description: `${details.label} plan, billed monthly after 30-day trial`,
        },
      }),
    }),
  );
  if (typeof planResponse.id !== 'string') {
    throw new Error('Razorpay did not return a subscription plan ID.');
  }

  const subscriptionResponse = await providerResponse(
    await fetch('https://api.razorpay.com/v1/subscriptions', {
      method: 'POST',
      headers: {
        Authorization: authorization,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        plan_id: planResponse.id,
        quantity: 1,
        customer_notify: 1,
        start_at: trialStart,
        notes: { user_id: userId, plan },
      }),
    }),
  );
  if (typeof subscriptionResponse.short_url !== 'string') {
    throw new Error('Razorpay did not return a hosted checkout URL.');
  }
  return subscriptionResponse.short_url;
}

async function createStripeCheckout(
  plan: Plan,
  currency: Currency,
  userId: string,
  email: string,
  siteUrl: string,
) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) throw new Error('Stripe credentials are not configured.');
  const details = PLAN_DETAILS[plan];
  const form = new URLSearchParams({
    mode: 'subscription',
    customer_email: email,
    success_url: `${siteUrl}/dashboard?checkout=success`,
    cancel_url: `${siteUrl}/#pricing`,
    'line_items[0][price_data][currency]': currency.toLowerCase(),
    'line_items[0][price_data][unit_amount]': String(
      details.prices[currency] * 100,
    ),
    'line_items[0][price_data][recurring][interval]': 'month',
    'line_items[0][price_data][product_data][name]': `${details.label} plan`,
    'line_items[0][quantity]': '1',
    'subscription_data[trial_period_days]': '30',
    'subscription_data[metadata][user_id]': userId,
    'subscription_data[metadata][plan]': plan,
    'metadata[user_id]': userId,
    'metadata[plan]': plan,
  });
  const session = await providerResponse(
    await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form,
    }),
  );
  if (typeof session.url !== 'string') {
    throw new Error('Stripe did not return a hosted checkout URL.');
  }
  return session.url;
}

export async function POST(request: Request) {
  try {
    if (process.env.NEXT_PUBLIC_BILLING_MODE !== 'live') {
      return NextResponse.json(
        { error: 'Live checkout is not enabled.' },
        { status: 403 },
      );
    }

    const body: unknown = await request.json();
    const plan = isRecord(body) ? body.plan : null;
    const currency = isRecord(body) ? body.currency : null;
    if (
      (plan !== 'growth' && plan !== 'scale') ||
      (currency !== 'INR' && currency !== 'USD')
    ) {
      return NextResponse.json(
        { error: 'Choose a valid plan and currency.' },
        { status: 400 },
      );
    }

    const authorization = request.headers.get('authorization');
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length)
      : null;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Supabase service credentials are not configured.' },
        { status: 500 },
      );
    }
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!user.email) {
      return NextResponse.json(
        { error: 'Your account needs an email address to start checkout.' },
        { status: 400 },
      );
    }

    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
    ).replace(/\/$/, '');
    const checkoutUrl =
      currency === 'INR'
        ? await createRazorpayCheckout(plan, user.id)
        : await createStripeCheckout(
            plan,
            currency,
            user.id,
            user.email,
            siteUrl,
          );
    return NextResponse.json({ checkoutUrl });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to create checkout.',
      },
      { status: 500 },
    );
  }
}
