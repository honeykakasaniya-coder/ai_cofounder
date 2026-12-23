export interface MockDailyMetric {
  date: string;
  grossSales: number;
  adSpend: number;
  amazonFees: number;
  shopifyFees: number;
  cogs: number;
  netProfit: number;
}

export interface MockProduct {
  sku: string;
  name: string;
  stock: number;
  unitPrice: number;
  unitCost: number;
  profitMargin: number;
}

export interface MockDemoFeatures {
  diagnostics: {
    title: string;
    badge: string;
    value: string;
    detail: string;
    note: string;
    tone: "emerald" | "rose" | "amber" | "violet";
    action?: string;
  }[];
  suggestions: {
    title: string;
    detail: string;
    impact: string;
  }[];
  digestChannels: {
    name: "Email" | "Slack" | "WhatsApp";
    description: string;
  }[];
  rivals: {
    sku: string;
    product: string;
    ownAsin: string;
    rivalAsin: string;
    ownPrice: number;
    rivalPrice: number;
    status: string;
  }[];
}

export const mockDemoFeatures: MockDemoFeatures = {
  diagnostics: [
    {
      title: "1. True Net Profit & Bleeder SKUs",
      badge: "Transactions",
      value: "₹1,42,500",
      detail: "net after Amazon fees & COGS",
      note: "2 SKU(s) under 15% net margin",
      tone: "emerald",
    },
    {
      title: "2. Ad Spend Leak & Negative Keywords",
      badge: "Ads Report",
      value: "₹18,400",
      detail: "wasted ad spend detected",
      note: "Across 14 search terms",
      tone: "rose",
      action: "Apply Negative Keywords to Amazon",
    },
    {
      title: "3. Stockout & Overstock Cash Radar",
      badge: "FBA Inventory",
      value: "3 SKUs",
      detail: "at risk of stockout within 9 days",
      note: "₹65,000 tied in slow stock",
      tone: "amber",
    },
    {
      title: "4. Returns & Listing Health Shield",
      badge: "Returns & Listings",
      value: "2.4%",
      detail: "return rate",
      note: "1 listing suppression warning",
      tone: "violet",
    },
  ],
  suggestions: [
    {
      title: "Block high-spend, zero-order search terms",
      detail:
        "Add the 14 wasteful search terms as negative keywords to protect this month's ad budget.",
      impact: "Save ₹18,400",
    },
    {
      title: "Replenish three fast-moving SKUs",
      detail:
        "Place a supplier order now; current cover is under 9 days for the at-risk products.",
      impact: "Prevent stockouts",
    },
    {
      title: "Review two low-margin products",
      detail:
        "Recheck COGS and pricing on the SKUs below 15% net margin before scaling spend.",
      impact: "Protect net margin",
    },
    {
      title: "Resolve the suppressed listing warning",
      detail:
        "Review the flagged listing content and restore eligibility to avoid lost sales.",
      impact: "Restore listing health",
    },
  ],
  digestChannels: [
    { name: "Email", description: "Daily profit & risk summary" },
    { name: "Slack", description: "Alerts to your team channel" },
    { name: "WhatsApp", description: "Morning brief on your phone" },
  ],
  rivals: [
    {
      sku: "NS-BTL-01",
      product: "Insulated Bamboo Bottle",
      ownAsin: "B0NSTAR001",
      rivalAsin: "B0RIVAL001",
      ownPrice: 2499,
      rivalPrice: 2399,
      status: "Rival undercuts by ₹100",
    },
    {
      sku: "NS-LMP-02",
      product: "Adjustable LED Desk Lamp",
      ownAsin: "B0NSTAR002",
      rivalAsin: "B0RIVAL002",
      ownPrice: 4299,
      rivalPrice: 4499,
      status: "Your offer holds the Buy Box",
    },
  ],
};

const salesByDay = [
  82400, 91700, 76800, 103500, 98900, 112600, 94500, 85600, 109200, 97800,
  118400, 101300, 88700, 114600, 105800, 93600, 122500, 108100, 97400, 116900,
  102700, 127300, 111400, 99500, 120800, 107600, 131200, 115300, 104900, 124600,
];

const dailyMetrics: MockDailyMetric[] = salesByDay.map((grossSales, index) => {
  const adSpend = Math.round(grossSales * (0.115 + (index % 4) * 0.006));
  const amazonFees = Math.round(grossSales * 0.125);
  const shopifyFees = Math.round(grossSales * 0.03);
  const cogs = Math.round(grossSales * (0.34 + (index % 3) * 0.01));
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - (salesByDay.length - index - 1));

  return {
    date: date.toISOString().slice(0, 10),
    grossSales,
    adSpend,
    amazonFees,
    shopifyFees,
    cogs,
    netProfit: grossSales - adSpend - amazonFees - shopifyFees - cogs,
  };
});

export const mockStoreData = {
  storeName: "Northstar Home & Living",
  currency: "INR",
  period: "Last 30 days",
  dailyMetrics,
  products: [
    {
      sku: "NS-BTL-01",
      name: "Insulated Bamboo Bottle",
      stock: 248,
      unitPrice: 2499,
      unitCost: 1449,
      profitMargin: 0.42,
    },
    {
      sku: "NS-LMP-02",
      name: "Adjustable LED Desk Lamp",
      stock: 86,
      unitPrice: 4299,
      unitCost: 3052,
      profitMargin: 0.29,
    },
    {
      sku: "NS-PET-03",
      name: "CloudSoft Pet Bed",
      stock: 17,
      unitPrice: 5799,
      unitCost: 4755,
      profitMargin: 0.18,
    },
    {
      sku: "NS-BLD-04",
      name: "Portable Blender Pro",
      stock: 64,
      unitPrice: 4899,
      unitCost: 5438,
      profitMargin: -0.11,
    },
    {
      sku: "NS-TWL-05",
      name: "Organic Cotton Towel Set",
      stock: 132,
      unitPrice: 3199,
      unitCost: 1759,
      profitMargin: 0.45,
    },
  ] satisfies MockProduct[],
};
