import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { detectAndAnalyzeReport } from '@/lib/amazonParsers';
import { runCsvAutoAnalysis } from '@/lib/autoStoreAnalysis';
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Initialize Supabase Admin Client (bypasses RLS safely on the server after verifying user token)
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  try {
    // 1. Verify the logged-in user from the Authorization header
    const authHeader = req.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized: Missing user token' }, { status: 401 });
    }

    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized: Invalid session' }, { status: 401 });
    }

    // 2. Read the parsed CSV rows sent from the dashboard frontend
    const body: unknown = await req.json();
    const rawRows = isRecord(body) && Array.isArray(body.rows) ? body.rows : [];
    const rows = rawRows.filter(isRecord);

    if (rows.length === 0 || rows.length !== rawRows.length) {
      return NextResponse.json({ error: 'No CSV rows received' }, { status: 400 });
    }

    // 3. Fetch the seller's existing COGS & Lead Times from sku_master
    const { data: existingSkus } = await supabaseAdmin
      .from('sku_master')
      .select('sku, cogs, lead_time_days')
      .eq('user_id', user.id);

    // 4. Run your Smart Report Router from lib/amazonParsers.ts
    const analysis = detectAndAnalyzeReport(rows, existingSkus || []);

    if (analysis.reportType === 'unknown') {
      return NextResponse.json(
        { error: analysis.summary.message, foundHeaders: analysis.summary.foundHeaders },
        { status: 400 }
      );
    }

    // 5. Auto-register any newly discovered SKUs into sku_master so the user can edit their COGS later
    if (analysis.detectedSkus.length > 0) {
      const existingSet = new Set((existingSkus || []).map((item) => item.sku));
      const newSkuRows = analysis.detectedSkus
        .filter((sku) => !existingSet.has(sku))
        .map((sku) => ({
          user_id: user.id,
          sku,
          cogs: 0,
          lead_time_days: 14,
        }));

      if (newSkuRows.length > 0) {
        await supabaseAdmin.from('sku_master').insert(newSkuRows);
      }
    }

    // 6. Replace old diagnostic record for this specific reportType with the fresh one
    await supabaseAdmin
      .from('store_diagnostics')
      .delete()
      .eq('user_id', user.id)
      .eq('report_type', analysis.reportType);

    const { error: insertError } = await supabaseAdmin
      .from('store_diagnostics')
      .insert({
        user_id: user.id,
        report_type: analysis.reportType,
        summary_json: analysis.summary,
      });

    if (insertError) {
      console.error('Supabase insert error:', insertError);
      return NextResponse.json(
        { error: `DB Error: ${insertError.message} (${insertError.details || insertError.code})` },
        { status: 500 }
      );
    }
    // 6b. Update top overview cards (Gross sales & Orders) when a transaction/sales report is uploaded
    if (analysis.reportType === 'transactions') {
      await supabaseAdmin.from('store_integrations').upsert(
        {
          user_id: user!.id,
          platform: 'amazon',
          is_connected: true,
          gross_sales: analysis.summary.totalGrossSales ?? 0,
          orders_count: analysis.summary.totalUnits ?? 0,
          last_synced_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,platform' }
     );
    }
// 6.5 Auto-run Buy Box & Profit Leak analysis on the uploaded store data
    const { data: integration } = await supabaseAdmin
      .from('store_integrations')
      .select('access_token')
      .eq('user_id', user.id)
      .maybeSingle();

    const { data: uploadedSkus } = await supabaseAdmin
      .from('sku_master')
      .select('asin, sku, title, price, net_margin, ad_spend, sales, return_rate')
      .eq('user_id', user.id);

    await runCsvAutoAnalysis(
      user.id,
      uploadedSkus || [],
      supabaseAdmin,
      integration?.access_token
    );
    // 7. Return the instant diagnostic results back to the dashboard
    return NextResponse.json({
      success: true,
      reportType: analysis.reportType,
      summary: analysis.summary,
      newSkusAdded: analysis.detectedSkus.length,
    });
  
}catch (err) {
    console.error('Upload diagnostic error:', err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Server error processing CSV',
      },
      { status: 500 }
    );
  }
}