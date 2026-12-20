import { SupabaseClient } from '@supabase/supabase-js';

export interface UploadedSkuRow {
  asin: string;
  sku?: string;
  title?: string;
  price?: number;
  net_margin?: number;
  ad_spend?: number;
  sales?: number;
  return_rate?: number;
  buy_box_price?: number;
}

export async function runCsvAutoAnalysis(
  userId: string,
  rows: UploadedSkuRow[],
  supabase: SupabaseClient,
  amazonAccessToken?: string | null,
  marketplaceId = 'A21TJRUUN4KGV' // Amazon India default
) {
  if (!rows || rows.length === 0) return;

  const suggestions: {
    user_id: string;
    category: string;
    title: string;
    impact_estimate: string;
    priority: string;
  }[] = [];

  // 1. Optional Live Buy Box Check (runs automatically if SP-API token exists; otherwise uses CSV buy_box_price)
  const liveBuyBoxMap = new Map<string, number>();
  const uniqueAsins = Array.from(new Set(rows.map((r) => r.asin).filter(Boolean))).slice(0, 20);

  if (amazonAccessToken && uniqueAsins.length > 0) {
    try {
      const url = `https://amazon.com{marketplaceId}&ItemType=Asin&Asins=${uniqueAsins.join(',')}`;
      const res = await fetch(url, {
        headers: { 'x-amz-access-token': amazonAccessToken },
      });
      if (res.ok) {
        const data = await res.json();
        for (const item of data.payload || []) {
          const compPrices = item.Product?.CompetitivePricing?.CompetitivePrices || [];
          const bb = Number(compPrices[0]?.Price?.LandedPrice?.Amount || 0);
          if (bb > 0) liveBuyBoxMap.set(item.ASIN, bb);
        }
      }
    } catch (err) {
      console.error('Live Buy Box lookup skipped:', err);
    }
  }

  // 2. Analyze every uploaded CSV row for Buy Box status & Profit Leaks
  for (const row of rows) {
    if (!row.asin) continue;

    const myPrice = Number(row.price || 0);
    const buyBoxPrice = liveBuyBoxMap.get(row.asin) || Number(row.buy_box_price || 0);
    const isWinningBuyBox = buyBoxPrice > 0 && myPrice > 0 ? myPrice <= buyBoxPrice : true;

    // Update sku_master so the Competitor & Buy Box Radar populates automatically
    await supabase
      .from('sku_master')
      .update({
        buy_box_price: buyBoxPrice > 0 ? buyBoxPrice : myPrice,
        lowest_competitor_price: buyBoxPrice > 0 ? buyBoxPrice : myPrice,
        is_winning_buy_box: isWinningBuyBox,
        last_checked_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('asin', row.asin);

    // Flag Buy Box losses
    if (!isWinningBuyBox && myPrice > buyBoxPrice && suggestions.length < 6) {
      const diff = Math.round(myPrice - buyBoxPrice);
      suggestions.push({
        user_id: userId,
        category: 'Buy Box Radar',
        title: `Lower price by ₹${diff + 1} on ${row.title || row.asin} (${row.asin}) to win the Buy Box.`,
        impact_estimate: '+18–25% Order Volume',
        priority: 'high',
      });
    }

    // Flag Low/Negative Margin Bleeder SKUs
    if (typeof row.net_margin === 'number' && row.net_margin < 10 && suggestions.length < 6) {
      suggestions.push({
        user_id: userId,
        category: 'Profit Leak',
        title: `Fix margin leak on ${row.title || row.asin} (currently ${row.net_margin.toFixed(1)}% net margin)—raise price or cut fees.`,
        impact_estimate: '+10% Net Profit',
        priority: 'high',
      });
    }

    // Flag High Ad Spend Leaks (ACoS > 35%)
    const sales = Number(row.sales || 0);
    const adSpend = Number(row.ad_spend || 0);
    if (sales > 0 && adSpend / sales > 0.35 && suggestions.length < 6) {
      const acos = Math.round((adSpend / sales) * 100);
      suggestions.push({
        user_id: userId,
        category: 'Ad Spend Leak',
        title: `Pause high-ACoS keywords on ${row.title || row.asin} (${acos}% ACoS is eating profit).`,
        impact_estimate: `Save ₹${Math.round(adSpend * 0.3)}/mo`,
        priority: 'medium',
      });
    }
  }

  // 3. Save ranked profit actions into store_diagnostics
  if (suggestions.length > 0) {
    await supabase.from('store_diagnostics').insert(suggestions);
  }
}