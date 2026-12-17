import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  try {
    const { userId, plan, accessToken } = (await req.json()) as {
      userId: string;
      plan: 'starter' | 'growth' | 'scale';
      accessToken?: string;
    };

    if (!userId || !['starter', 'growth', 'scale'].includes(plan)) {
      return NextResponse.json({ error: 'Invalid user or plan' }, { status: 400 });
    }

    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, supabaseKey, {
      global: accessToken
        ? { headers: { Authorization: `Bearer ${accessToken}` } }
        : undefined,
    });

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

    const { error } = await supabase.from('user_subscriptions').upsert(
      {
        user_id: userId,
        plan,
        ...planConfig,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, plan, ...planConfig });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to activate plan';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}