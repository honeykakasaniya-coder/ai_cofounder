import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      plan: 'starter' | 'growth' | 'scale';
    };
    const plan = body.plan;

    if (!['starter', 'growth', 'scale'].includes(plan)) {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });
    }

    if (
      plan !== 'starter' &&
      process.env.NEXT_PUBLIC_BILLING_MODE !== 'trial_bypass'
    ) {
      return NextResponse.json(
        { error: 'Trial activation is not enabled.' },
        { status: 403 },
      );
    }

    const authorization = req.headers.get('authorization');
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

    const planConfig = {
      starter: {
        status: 'active',
        trial_ends_at: null,
        ai_messages_limit: 15,
        max_stores: 1,
      },
      growth: {
        status: 'trialing',
        trial_ends_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        ai_messages_limit: -1,
        max_stores: 3,
      },
      scale: {
        status: 'trialing',
        trial_ends_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        ai_messages_limit: -1,
        max_stores: 999,
      },
    }[plan];

    const now = new Date().toISOString();
    const { error } = await supabase.from('user_subscriptions').upsert(
      {
        user_id: user.id,
        plan,
        ...planConfig,
        updated_at: now,
      },
      { onConflict: 'user_id' }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        plan_tier: plan,
        trial_ends_at: planConfig.trial_ends_at,
      })
      .eq('id', user.id);
    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, plan, ...planConfig });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to activate plan';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}