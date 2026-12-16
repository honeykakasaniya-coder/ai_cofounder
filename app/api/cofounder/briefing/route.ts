import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    const { storeId, storeName = 'arkavio' } = await req.json();

    // 1. Fetch latest metrics from Supabase (adjust table/column names if needed)
    const { data: skus } = await supabase
      .from('sku_settings')
      .select('sku, cogs, lead_time_days')
      .eq('store_id', storeId);

    const skuCount = skus?.length ?? 0;

    // Build store context for the briefing
    const storeContext = `
      Store Name: ${storeName}
      Tracked SKUs with COGS: ${skuCount}
      Status: Amazon SP-API & CSV Diagnostic Modules active.
    `;

    // 2. Generate 45-second spoken script via OpenAI (if key exists) or instant fallback
    let script = `Good morning! Here is your daily briefing for ${storeName}. You currently have ${skuCount} SKUs configured with COGS tracking. Your top priority today is connecting your latest Amazon Ads Search Term and FBA Inventory reports so I can flag wasted ad spend and prevent stockouts before they hit your margin. Have a productive day!`;

    if (process.env.OPENAI_API_KEY) {
      const aiRes = await fetch('https://openai.com', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are an executive AI Co-Founder for an Amazon e-commerce brand. Start with "Good morning!" and deliver a crisp, natural 45-second spoken morning briefing (around 90–110 words) covering store health, cash flow risks, and the #1 priority action for today. Do not use markdown, bullet points, or emojis so text-to-speech reads it smoothly.',
            },
            {
              role: 'user',
              content: `Generate today's morning briefing using this store snapshot:\n${storeContext}`,
            },
          ],
          temperature: 0.6,
        }),
      });

      if (aiRes.ok) {
        const aiData = await aiRes.json();
        const generated = aiData.choices?.[0]?.message?.content?.trim();
        if (generated) script = generated;
      }
    }

    return NextResponse.json({
      greeting: 'Good morning!',
      script,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to generate morning briefing',
      },
      { status: 500 }
    );
  }
}