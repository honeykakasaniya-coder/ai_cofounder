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
    <div className="rounded-2xl border border-slate-300/80 bg-[#F8FAFC] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Gross Sales vs. Net Profit Trend</h2>
          <p className="text-xs text-slate-500">Track revenue momentum against true post-fee margin</p>
        </div>

        {showRangeControls && (
          <div className="flex items-center gap-1 rounded-lg border border-slate-300/80 bg-slate-100 p-1">
            {(['7D', '30D', '90D'] as const).map((item) => (
              <button
                key={item}
                onClick={() => onRangeChange(item)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  range === item
                    ? 'bg-blue-600 text-white shadow'
                    : 'bg-slate-200/70 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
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
                <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0D9488" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#0D9488" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" vertical={false} />
            <XAxis dataKey="date" stroke="#64748B" fontSize={11} tickLine={false} />
            <YAxis stroke="#64748B" fontSize={11} tickLine={false} tickFormatter={(v) => money(Number(v))} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#F8FAFC',
                borderColor: '#CBD5E1',
                borderRadius: '12px',
                fontSize: '12px',
                color: '#0F172A',
              }}
              formatter={(value) => [money(Number(value ?? 0)), '']}
            />
            <Area
              type="monotone"
              dataKey="grossSales"
              name="Gross Sales"
              stroke="#2563EB"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#salesGrad)"
            />
            <Area
              type="monotone"
              dataKey="netProfit"
              name="Net Profit"
              stroke="#0D9488"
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