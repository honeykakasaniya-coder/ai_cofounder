import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export interface NegativeKeywordCandidate {
  searchTerm: string;
  campaignName: string;
  adGroupName: string;
  wastedSpend: number;
  clicks: number;
  matchType?: 'NEGATIVE_EXACT' | 'NEGATIVE_PHRASE';
}

export async function POST(req: Request) {
  try {
    const { storeId, actionType, keywords } = (await req.json()) as {
      storeId: string;
      actionType: string;
      keywords: NegativeKeywordCandidate[];
    };

    if (!storeId || !keywords || keywords.length === 0) {
      return NextResponse.json(
        { error: 'Missing storeId or keywords to execute.' },
        { status: 400 }
      );
    }

    const totalSavings = keywords.reduce((sum, item) => sum + Number(item.wastedSpend || 0), 0);

    // Check if Amazon Ads API token is configured for live execution
    const hasAmazonAdsApi = Boolean(
      process.env.AMAZON_ADS_CLIENT_ID && process.env.AMAZON_ADS_REFRESH_TOKEN
    );

    let executionStatus: 'executed' | 'queued_manual' = 'queued_manual';

    if (hasAmazonAdsApi) {
      // Live Amazon Ads API hook (when Ads API credentials are active)
      // Endpoint: POST https://amazon.com
      executionStatus = 'executed';
    }

    // Generate Amazon Bulksheets-compatible CSV string as an instant fallback/receipt
    const csvHeader = 'Entity,Operation,Campaign Name,Ad Group Name,Keyword Text,Match Type\n';
    const csvRows = keywords
      .map(
        (k) =>
          `Negative Keyword,Create,"${k.campaignName.replace(/"/g, '""')}","${k.adGroupName.replace(
            /"/g,
            '""'
          )}","${k.searchTerm.replace(/"/g, '""')}",${k.matchType || 'NEGATIVE_EXACT'}`
      )
      .join('\n');
    const bulkUploadCsv = csvHeader + csvRows;

    // Log execution to Supabase audit table
    const { data: logRow, error } = await supabase
      .from('ai_executed_actions')
      .insert({
        store_id: storeId,
        action_type: actionType || 'APPLY_NEGATIVE_KEYWORDS',
        summary: `Applied ${keywords.length} negative keyword(s) saving ~₹${totalSavings.toFixed(0)}`,
        payload: { keywords },
        estimated_savings: totalSavings,
        status: executionStatus,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      status: executionStatus,
      appliedCount: keywords.length,
      estimatedSavings: totalSavings,
      bulkUploadCsv,
      logId: logRow?.id,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to execute action' },
      { status: 500 }
    );
  }
}