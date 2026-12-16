export interface SkuMasterInput {
  sku: string;
  cogs: number;
  lead_time_days: number;
}

export interface DiagnosticResult {
  reportType: 'transactions' | 'ads' | 'inventory' | 'returns' | 'health' | 'unknown';
  summary: DiagnosticSummary;
  detectedSkus: string[];
}

export interface BleederSku {
  sku: string;
  sales: number;
  fees: number;
  netProfit: number;
  marginPct: number;
  missingCogs: boolean;
}

export interface NegativeKeywordDiagnostic {
  term: string;
  clicks: number;
  spend: number;
}

export interface StockoutRisk {
  sku: string;
  available: number;
  inbound: number;
  daysOfCover: number;
  leadTime: number;
}

export interface HighReturnSku {
  sku: string;
  count: number;
  reasons: string[];
  comments: string[];
}

export interface DiagnosticSummary {
  message?: string;
  foundHeaders?: string[];
  totalGrossSales?: number;
  totalUnits?: number;
  totalNetProfit?: number;
  bleederCount?: number;
  bleederSkus?: BleederSku[];
  totalWastedSpend?: number;
  wastedTermCount?: number;
  topNegativeKeywords?: NegativeKeywordDiagnostic[];
  stockoutCount?: number;
  stockoutRisks?: StockoutRisk[];
  overstockCount?: number;
  overstockTraps?: Array<{ sku: string; available: number; daysOfCover: number }>;
  totalReturns?: number;
  highReturnSkus?: HighReturnSku[];
  suppressedCount?: number;
  suppressedListings?: Array<{ sku: string; status: string; reason: string }>;
}

// Helper to clean numbers like "₹1,250.50" or "-45.00" into standard JS numbers
function cleanNumber(val: unknown): number {
  if (val === null || val === undefined || val === '') return 0;
  const cleaned = String(val).replace(/[^0-9.-]+/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

// Helper to match headers case-insensitively
function getCol(row: Record<string, unknown>, possibleNames: string[]): unknown {
  const keys = Object.keys(row);
  for (const name of possibleNames) {
    const found = keys.find((k) => k.trim().toLowerCase() === name.toLowerCase());
    if (found !== undefined) return row[found];
  }
  return undefined;
}

function hasAnyHeader(headers: string[], candidates: string[]): boolean {
  return candidates.some((c) => headers.includes(c.toLowerCase()));
}

export function detectAndAnalyzeReport(
  rows: Record<string, unknown>[],
  skuMasterList: SkuMasterInput[] = []
): DiagnosticResult {
  if (!rows || rows.length === 0) {
    return { reportType: 'unknown', summary: { message: 'Empty CSV file' }, detectedSkus: [] };
  }

  const headers = Object.keys(rows[0]).map((h) => h.trim().toLowerCase());
  const skuMap = new Map(skuMasterList.map((item) => [item.sku, item]));
  const detectedSkus = new Set<string>();

 // ---------------------------------------------------------
  // 1. TRANSACTION / BUSINESS / ORDERS REPORT (True Net Profit & Bleeder SKUs)
  // ---------------------------------------------------------
  const isTransactionReport =
    hasAnyHeader(headers, ['product sales', 'ordered product sales', 'item-price', 'principal']) &&
    hasAnyHeader(headers, ['sku', 'seller-sku', '(child) asin', '(parent) asin', 'asin', 'date']);

  if (isTransactionReport) {
    const skuStats: Record<string, { sales: number; fees: number; units: number; refunds: number }> = {};

    for (const row of rows) {
      const rawKey = String(getCol(row, ['sku', 'seller-sku', '(child) asin', 'asin']) || '').trim();
      const dateKey = String(getCol(row, ['date']) || '').trim();
      const key = rawKey || (dateKey ? `Date: ${dateKey}` : '');
      if (!key) continue;
      if (rawKey) detectedSkus.add(rawKey);

      if (!skuStats[key]) skuStats[key] = { sales: 0, fees: 0, units: 0, refunds: 0 };

      const type = String(getCol(row, ['type', 'transaction type']) || '').toLowerCase();
      const sales = cleanNumber(getCol(row, ['product sales', 'ordered product sales', 'item-price', 'principal']));
      const sellingFees = cleanNumber(getCol(row, ['selling fees', 'commission']));
      const fbaFees = cleanNumber(getCol(row, ['fba fees', 'fulfillment fee']));
      const otherFees = cleanNumber(getCol(row, ['other transaction fees', 'other', 'shipping credits', 'promotional rebates']));
      const qty = cleanNumber(getCol(row, ['quantity', 'units ordered', 'quantity shipped']));

      if (type.includes('refund')) {
        skuStats[key].refunds += Math.abs(sales);
      } else {
        skuStats[key].sales += sales;
        skuStats[key].units += qty || (sales > 0 ? 1 : 0);
      }
      skuStats[key].fees += Math.abs(sellingFees) + Math.abs(fbaFees) + Math.abs(otherFees);
    }

    const bleederSkus: BleederSku[] = [];
    let totalNetProfit = 0;
    let totalGrossSales = 0;
    let totalUnits = 0;

    for (const [sku, stat] of Object.entries(skuStats)) {
      const cogsPerUnit = skuMap.get(sku)?.cogs || 0;
      const totalCogs = stat.units * cogsPerUnit;
      const netProfit = stat.sales - stat.fees - stat.refunds - totalCogs;
      const marginPct = stat.sales > 0 ? (netProfit / stat.sales) * 100 : 0;

      totalGrossSales += stat.sales;
      totalUnits += stat.units;
      totalNetProfit += netProfit;

      if (marginPct < 15 && stat.sales > 0) {
        bleederSkus.push({
          sku,
          sales: Math.round(stat.sales),
          fees: Math.round(stat.fees),
          netProfit: Math.round(netProfit),
          marginPct: Number(marginPct.toFixed(1)),
          missingCogs: cogsPerUnit === 0,
        });
      }
    }

    return {
      reportType: 'transactions',
      detectedSkus: Array.from(detectedSkus),
      summary: {
        totalGrossSales: Math.round(totalGrossSales),
        totalUnits: Math.round(totalUnits),
        totalNetProfit: Math.round(totalNetProfit),
        bleederCount: bleederSkus.length,
        bleederSkus: bleederSkus.sort((a, b) => a.netProfit - b.netProfit).slice(0, 10),
      },
    };
  }
  // ---------------------------------------------------------
  // 2. SPONSORED PRODUCTS SEARCH TERM REPORT (Wasted Ad Spend)
  // ---------------------------------------------------------
  if (
    hasAnyHeader(headers, ['customer search term', 'search term', 'matched target']) &&
    hasAnyHeader(headers, ['clicks', 'spend', 'impressions'])
  ) {
    let totalWastedSpend = 0;
    const negativeKeywords: NegativeKeywordDiagnostic[] = [];

    for (const row of rows) {
      const term = String(getCol(row, ['customer search term', 'search term', 'matched target']) || '').trim();
      const clicks = cleanNumber(getCol(row, ['clicks']));
      const spend = cleanNumber(getCol(row, ['spend', 'cost']));
      const orders = cleanNumber(
        getCol(row, ['7 day total orders (#)', '14 day total orders (#)', '7 day total orders', '14 day total orders', 'orders'])
      );

      if (clicks >= 5 && orders === 0 && spend > 0) {
        totalWastedSpend += spend;
        negativeKeywords.push({
          term,
          clicks,
          spend: Number(spend.toFixed(2)),
        });
      }
    }

    return {
      reportType: 'ads',
      detectedSkus: Array.from(detectedSkus),
      summary: {
        totalWastedSpend: Math.round(totalWastedSpend),
        wastedTermCount: negativeKeywords.length,
        topNegativeKeywords: negativeKeywords.sort((a, b) => b.spend - a.spend).slice(0, 15),
      },
    };
  }

  // ---------------------------------------------------------
  // 3. FBA INVENTORY REPORT (Stockouts & Overstock Traps)
  // ---------------------------------------------------------
  if (hasAnyHeader(headers, ['afn-fulfillable-quantity', 'available', 'sellable quantity', 'afn-total-quantity'])) {
    const stockoutRisks: StockoutRisk[] = [];
    const overstockTraps: Array<{ sku: string; available: number; daysOfCover: number }> = [];

    for (const row of rows) {
      const sku = String(getCol(row, ['sku', 'seller-sku', 'merchant sku']) || '').trim();
      if (!sku) continue;
      detectedSkus.add(sku);

      const available = cleanNumber(getCol(row, ['afn-fulfillable-quantity', 'available', 'sellable quantity']));
      const inbound = cleanNumber(getCol(row, ['afn-inbound-working-quantity', 'afn-inbound-shipped-quantity', 'inbound']));
      const unitsShipped30d = cleanNumber(getCol(row, ['units-shipped-t30', 'units shipped (last 30 days)', 'units-shipped-last-30-days']));

      const dailyVelocity = unitsShipped30d > 0 ? unitsShipped30d / 30 : 0.5;
      const daysOfCover = Math.round((available + inbound) / dailyVelocity);
      const leadTime = skuMap.get(sku)?.lead_time_days || 14;

      if (daysOfCover <= leadTime) {
        stockoutRisks.push({ sku, available, inbound, daysOfCover, leadTime });
      } else if (daysOfCover > 180 && available > 10) {
        overstockTraps.push({ sku, available, daysOfCover });
      }
    }

    return {
      reportType: 'inventory',
      detectedSkus: Array.from(detectedSkus),
      summary: {
        stockoutCount: stockoutRisks.length,
        stockoutRisks: stockoutRisks.slice(0, 10),
        overstockCount: overstockTraps.length,
        overstockTraps: overstockTraps.slice(0, 10),
      },
    };
  }

  // ---------------------------------------------------------
  // 4. CUSTOMER RETURNS REPORT (Return Root Causes)
  // ---------------------------------------------------------
  if (hasAnyHeader(headers, ['return-date', 'return date', 'customer-comments', 'customer comments', 'detailed-disposition'])) {
    const returnMap: Record<string, { count: number; reasons: string[]; comments: string[] }> = {};

    for (const row of rows) {
      const sku = String(getCol(row, ['sku', 'seller-sku']) || '').trim();
      if (!sku) continue;
      detectedSkus.add(sku);

      if (!returnMap[sku]) returnMap[sku] = { count: 0, reasons: [], comments: [] };
      returnMap[sku].count += 1;

      const reason = String(getCol(row, ['reason', 'return reason']) || '').trim();
      const comment = String(getCol(row, ['customer-comments', 'customer comments']) || '').trim();
      if (reason && !returnMap[sku].reasons.includes(reason)) returnMap[sku].reasons.push(reason);
      if (comment && returnMap[sku].comments.length < 5) returnMap[sku].comments.push(comment);
    }

    const highReturnSkus = Object.entries(returnMap)
      .map(([sku, data]) => ({ sku, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      reportType: 'returns',
      detectedSkus: Array.from(detectedSkus),
      summary: {
        totalReturns: rows.length,
        highReturnSkus,
      },
    };
  }

  // ---------------------------------------------------------
  // 5. LISTING QUALITY / ALL LISTINGS REPORT (Policy & Listing Risk)
  // ---------------------------------------------------------
  if (hasAnyHeader(headers, ['status', 'listing status']) && hasAnyHeader(headers, ['sku', 'seller-sku', 'item-name'])) {
    const suppressedListings: Array<{ sku: string; status: string; reason: string }> = [];

    for (const row of rows) {
      const sku = String(getCol(row, ['sku', 'seller-sku']) || '').trim();
      const status = String(getCol(row, ['status', 'listing status']) || '').trim();
      const reason = String(getCol(row, ['reason', 'issue description', 'defect']) || 'Inactive / Suppressed').trim();

      if (sku) detectedSkus.add(sku);
      if (status.toLowerCase().includes('suppress') || status.toLowerCase().includes('inactive')) {
        suppressedListings.push({ sku, status, reason });
      }
    }

    return {
      reportType: 'health',
      detectedSkus: Array.from(detectedSkus),
      summary: {
       
        suppressedCount: suppressedListings.length,
        suppressedListings: suppressedListings.slice(0, 15),
      },
    };
  }

  return {
    reportType: 'unknown',
    detectedSkus: [],
    summary: {
      message: `Unrecognized CSV format. Detected columns: [${headers.slice(0, 6).join(', ')}]. Please upload an Amazon Transaction, Business, Search Term, FBA Inventory, Returns, or Listing report.`,
      foundHeaders: headers.slice(0, 8),
    },
  };
}