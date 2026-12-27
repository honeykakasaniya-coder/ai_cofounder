'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export interface DailyMetricPoint {
  date: string;
  grossSales: number;
  netProfit: number;
}

interface SalesProfitChartProps {
  data: DailyMetricPoint[];
  range: '7D' | '30D' | '90D';
  onRangeChange: (range: '7D' | '30D' | '90D') => void;
  showRangeControls?: boolean;
  currencyCode?: 'USD' | 'INR';
  currencyMultiplier?: number;
}

export default function SalesProfitChart({
  data,
  range,
  onRangeChange,
  showRangeControls = true,
  currencyCode = 'INR',
  currencyMultiplier = 1,
}: SalesProfitChartProps) {
  const locale = currencyCode === 'INR' ? 'en-IN' : 'en-US';
  const money = (value: number) =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value * currencyMultiplier);

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 text-slate-900 shadow-xs dark:border-white/[0.08] dark:bg-[#1A1D24] dark:text-slate-100">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Gross Sales vs. Net Profit Trend</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Track revenue momentum against true post-fee margin</p>
        </div>

        {showRangeControls && (
          <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 p-1 dark:border-white/[0.08] dark:bg-[#161920]">
            {(['7D', '30D', '90D'] as const).map((item) => (
              <button
                key={item}
                onClick={() => onRangeChange(item)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  range === item
                    ? 'bg-[#1E3A8A] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#242832] dark:hover:text-slate-100'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
            <defs>
              <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-sales)" stopOpacity={0.25} />
                <stop offset="95%" stopColor="var(--chart-sales)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#059669" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" vertical={false} />
            <XAxis dataKey="date" stroke="#64748B" fontSize={11} tickLine={false} />
            <YAxis stroke="#64748B" fontSize={11} tickLine={false} tickFormatter={(v) => money(Number(v))} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                borderRadius: '12px',
                fontSize: '12px',
                color: 'var(--foreground)',
              }}
              formatter={(value) => [money(Number(value ?? 0)), '']}
            />
            <Area
              type="monotone"
              dataKey="grossSales"
              name="Gross Sales"
              stroke="var(--chart-sales)"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#salesGrad)"
            />
            <Area
              type="monotone"
              dataKey="netProfit"
              name="Net Profit"
              stroke="#059669"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#profitGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}