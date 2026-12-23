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
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">Gross Sales vs. Net Profit Trend</h2>
          <p className="text-xs text-zinc-400">Track revenue momentum against true post-fee margin</p>
        </div>

        {showRangeControls && (
          <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
            {(['7D', '30D', '90D'] as const).map((item) => (
              <button
                key={item}
                onClick={() => onRangeChange(item)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  range === item
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-zinc-400 hover:text-zinc-200'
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
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
            <XAxis dataKey="date" stroke="#71717a" fontSize={11} tickLine={false} />
            <YAxis stroke="#71717a" fontSize={11} tickLine={false} tickFormatter={(v) => money(Number(v))} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#18181b',
                borderColor: '#3f3f46',
                borderRadius: '8px',
                fontSize: '12px',
              }}
              formatter={(value) => [money(Number(value ?? 0)), '']}
            />
            <Area
              type="monotone"
              dataKey="grossSales"
              name="Gross Sales"
              stroke="#3b82f6"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#salesGrad)"
            />
            <Area
              type="monotone"
              dataKey="netProfit"
              name="Net Profit"
              stroke="#10b981"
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