import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

type Plan = 'starter' | 'growth' | 'scale';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function verifyHmac(
  payload: string,
  signature: string,
  secret: string,
  encoding: 'hex' | 'base64' = 'hex',
) {
  const expected = createHmac('sha256', secret).update(payload).digest();
  let received: Buffer;
  try {
    received = Buffer.from(signature, encoding);
  } catch {
    return false;
  }
  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}

function verifyStripeSignature(payload: string, header: string, secret: string) {
  const values = header.split(',').map((part) => part.split('=', 2));
  const timestamp = values.find(([key]) => key === 't')?.[1];
  const signatures = values
    .filter(([key]) => key === 'v1')
    .map(([, value]) => value);
  if (!timestamp || signatures.length === 0) return false;

  const timestampSeconds = Number(timestamp);
  if (
    !Number.isFinite(timestampSeconds) ||
    Math.abs(Date.now() / 1000 - timestampSeconds) > 5 * 60
  ) {
    return false;
  }
  const signedPayload = `${timestamp}.${payload}`;
  return signatures.some((signature) =>
    verifyHmac(signedPayload, signature, secret),
  );
}

function parsePlan(value: unknown): Plan | null {
  return value === 'growth' || value === 'scale' ? value : null;
}

function getUnixDate(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value)
    ? new Date(value * 1000).toISOString()
    : null;
}

async function saveSubscription(
  userId: string,
  plan: Plan,
  status: string,
  trialEndsAt: string | null,
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Supabase service credentials are not configured.');
  }
  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const isStarter = plan === 'starter';
  const now = new Date().toISOString();
  const { error: subscriptionError } = await supabase
    .from('user_subscriptions')
    .upsert(
      {
        user_id: userId,
        plan,
        status,
        trial_ends_at: isStarter ? null : trialEndsAt,
        ai_messages_limit: isStarter ? 15 : -1,
        max_stores: plan === 'scale' ? 999 : plan === 'growth' ? 3 : 1,
        updated_at: now,
      },
      { onConflict: 'user_id' },
    );
  if (subscriptionError) throw subscriptionError;

  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      plan_tier: plan,
      trial_ends_at: isStarter ? null : trialEndsAt,
    })
    .eq('id', userId);
  if (profileError) throw profileError;
}

async function handleStripeEvent(event: Record<string, unknown>) {
  const eventType = event.type;
  if (
    eventType !== 'customer.subscription.created' &&
    eventType !== 'customer.subscription.updated' &&
    eventType !== 'customer.subscription.deleted'
  ) {
    return;
  }

  const data = isRecord(event.data) ? event.data : null;
  const subscription = data && isRecord(data.object) ? data.object : null;
  if (!subscription) throw new Error('Invalid Stripe subscription event.');
  const metadata = isRecord(subscription.metadata) ? subscription.metadata : {};
  const userId = metadata.user_id;
  const plan = parsePlan(metadata.plan);
  if (typeof userId !== 'string' || !plan) {
    throw new Error('Stripe subscription is missing user or plan metadata.');
  }

  const providerStatus =
    eventType === 'customer.subscription.deleted'
      ? 'canceled'
      : typeof subscription.status === 'string'
        ? subscription.status
        : null;
  if (
    providerStatus !== 'trialing' &&
    providerStatus !== 'active' &&
    providerStatus !== 'past_due' &&
    providerStatus !== 'canceled'
  ) {
    return;
  }
  const nextPlan = providerStatus === 'canceled' ? 'starter' : plan;
  await saveSubscription(
    userId,
    nextPlan,
    providerStatus,
    getUnixDate(subscription.trial_end),
  );
}

async function handleRazorpayEvent(event: Record<string, unknown>) {
  if (typeof event.event !== 'string') {
    throw new Error('Invalid Razorpay event.');
  }
  const payload = isRecord(event.payload) ? event.payload : {};
  const subscriptionPayload = isRecord(payload.subscription)
    ? payload.subscription
    : null;
  const subscription =
    subscriptionPayload && isRecord(subscriptionPayload.entity)
      ? subscriptionPayload.entity
      : null;
  if (!subscription) throw new Error('Invalid Razorpay subscription event.');

  const notes = isRecord(subscription.notes) ? subscription.notes : {};
  const userId = notes.user_id;
  const plan = parsePlan(notes.plan);
  if (typeof userId !== 'string' || !plan) {
    throw new Error('Razorpay subscription is missing user or plan metadata.');
  }

  const providerStatus =
    typeof subscription.status === 'string' ? subscription.status : '';
  let status: string;
  let nextPlan: Plan = plan;
  if (
    event.event === 'subscription.cancelled' ||
    event.event === 'subscription.completed' ||
    providerStatus === 'cancelled' ||
    providerStatus === 'completed'
  ) {
    status = 'canceled';
    nextPlan = 'starter';
  } else if (event.event === 'subscription.halted' || providerStatus === 'halted') {
    status = 'past_due';
  } else if (
    event.event === 'subscription.charged' ||
    providerStatus === 'active'
  ) {
    status = 'active';
  } else if (
    event.event === 'subscription.authenticated' ||
    providerStatus === 'authenticated' ||
    (typeof subscription.start_at === 'number' &&
      subscription.start_at * 1000 > Date.now())
  ) {
    status = 'trialing';
  } else {
    return;
  }

  await saveSubscription(
    userId,
    nextPlan,
    status,
    getUnixDate(subscription.start_at),
  );
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const stripeSignature = request.headers.get('stripe-signature');
  const razorpaySignature = request.headers.get('x-razorpay-signature');

  try {
    let event: unknown;
    if (stripeSignature) {
      const secret = process.env.STRIPE_WEBHOOK_SECRET;
      if (!secret) {
        return NextResponse.json(
          { error: 'Stripe webhook secret is not configured.' },
          { status: 500 },
        );
      }
      if (!verifyStripeSignature(rawBody, stripeSignature, secret)) {
        return NextResponse.json({ error: 'Invalid signature.' }, { status: 401 });
      }
      event = JSON.parse(rawBody);
      if (!isRecord(event)) throw new Error('Invalid Stripe event payload.');
      await handleStripeEvent(event);
    } else if (razorpaySignature) {
      const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
      if (!secret) {
        return NextResponse.json(
          { error: 'Razorpay webhook secret is not configured.' },
          { status: 500 },
        );
      }
      if (!verifyHmac(rawBody, razorpaySignature, secret)) {
        return NextResponse.json({ error: 'Invalid signature.' }, { status: 401 });
      }
      event = JSON.parse(rawBody);
      if (!isRecord(event)) throw new Error('Invalid Razorpay event payload.');
      await handleRazorpayEvent(event);
    } else {
      return NextResponse.json(
        { error: 'Missing payment provider signature.' },
        { status: 400 },
      );
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to process webhook.',
      },
      { status: 500 },
    );
  }
}
