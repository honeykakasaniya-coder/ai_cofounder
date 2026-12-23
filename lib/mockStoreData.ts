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
