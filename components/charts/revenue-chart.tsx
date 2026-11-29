"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatNaira, formatNairaCompact, formatNumber } from "@/lib/format";

export type RevenuePoint = { label: string; revenue: number; orders: number };

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { payload: RevenuePoint }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-foreground">{label}</p>
      <p className="mt-1 text-primary-dark">{formatNaira(point.revenue)}</p>
      <p className="text-muted-foreground">{formatNumber(point.orders)} orders</p>
    </div>
  );
}

/** Revenue (kobo) per period bucket, with order counts in the tooltip. */
export function RevenueChart({ data, height = 260 }: { data: RevenuePoint[]; height?: number }) {
  const interval = data.length > 16 ? Math.ceil(data.length / 12) - 1 : 0;
  return (
    <div style={{ height }} role="img" aria-label="Revenue chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#efe4d6" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "#6b7280" }}
            axisLine={false}
            tickLine={false}
            interval={interval}
          />
          <YAxis
            tickFormatter={(value: number) => formatNairaCompact(value)}
            tick={{ fontSize: 11, fill: "#6b7280" }}
            axisLine={false}
            tickLine={false}
            width={64}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "#fbebdd", opacity: 0.6 }} />
          <Bar dataKey="revenue" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={44} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal ranking bars (e.g. revenue by product). */
export function RankBars({ rows }: { rows: { label: string; value: number; caption?: string }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="grid gap-3">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium">{row.label}</span>
            <span className="shrink-0 font-semibold text-primary-dark">
              {formatNaira(row.value)}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(row.value / max) * 100}%` }}
            />
          </div>
          {row.caption ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{row.caption}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
