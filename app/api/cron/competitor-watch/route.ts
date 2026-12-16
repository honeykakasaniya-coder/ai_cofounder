import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('authorization');
    if (
      process.env.CRON_SECRET &&
      authHeader !== `Bearer ${process.env.CRON_SECRET}`
    ) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: trackedItems, error } = await supabase
      .from('tracked_asins')
      .select('*');

    if (error) throw error;
    if (!trackedItems || trackedItems.length === 0) {
      return NextResponse.json({ success: true, checked: 0, message: 'No ASINs tracked yet.' });
    }

    let alertsTriggered = 0;

    for (const item of trackedItems) {
      const oldCompPrice = Number(item.competitor_price || 0);
      const myPrice = Number(item.my_price || 0);

      // In production with live SP-API keys, fetch live pricing from:
      // GET https://amazon.com{item.competitor_asin}
      // Fallback check: evaluate current stored prices & stock
      let alertStatus = 'ok';
      let alertMessage = 'Pricing & Buy Box stable.';

      if (!item.competitor_in_stock) {
        alertStatus = 'out_of_stock';
        alertMessage = `Competitor (${item.competitor_asin}) is OUT OF STOCK — Raise ad bids by 15% to capture demand!`;
        alertsTriggered++;
      } else if (oldCompPrice > 0 && myPrice > 0 && oldCompPrice < myPrice * 0.9) {
        const dropPct = Math.round(((myPrice - oldCompPrice) / myPrice) * 100);
        alertStatus = 'price_drop';
        alertMessage = `Competitor (${item.competitor_asin}) is ${dropPct}% cheaper (₹${oldCompPrice} vs ₹${myPrice}) — Review coupon or Buy Box share.`;
        alertsTriggered++;
      } else if (item.buy_box_owner === 'Hijacker') {
        alertStatus = 'hijack_risk';
        alertMessage = `Unauthorized seller detected on ${item.my_asin} — Send Brand Registry cease & desist.`;
        alertsTriggered++;
      }

      await supabase
        .from('tracked_asins')
        .update({
          alert_status: alertStatus,
          alert_message: alertMessage,
          last_checked_at: new Date().toISOString(),
        })
        .eq('id', item.id);
    }

    return NextResponse.json({
      success: true,
      checked: trackedItems.length,
      alertsTriggered,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Competitor watch check failed',
      },
      { status: 500 }
    );
  }
}