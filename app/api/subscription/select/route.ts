import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const { userId, plan } = (await req.json()) as {
      userId: string;
      plan: 'starter' | 'growth' | 'scale';
    };

    if (!userId || !['starter', 'growth', 'scale'].includes(plan)) {
      return NextResponse.json({ error: 'Invalid user or plan' }, { status: 400 });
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
        ai_messages_limit: -1, // Unlimited
        max_stores: 3,
      },
      scale: {
        status: 'trialing',
        trial_ends_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        ai_messages_limit: -1, // Unlimited
        max_stores: 999,
      },
    }[plan];

    const { error } = await supabase.from('user_subscriptions').upsert({
      user_id: userId,
      plan,
      ...planConfig,
      ai_messages_used: 0,
      updated_at: new Date().toISOString(),
    });

    if (error) throw error;

    return NextResponse.json({ success: true, plan, ...planConfig });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to activate plan';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}