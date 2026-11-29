"use client";

import { Clock } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { EmptyState, ErrorState, Spinner } from "@/components/common/states";
import { errorMessage } from "@/lib/api/client";
import { usePreferredTime } from "@/lib/api/queries";
import { formatNumber } from "@/lib/format";

/** When a rep's customers (or one customer) usually buy, from completed orders by Lagos hour. */
export function PreferredTimePanel({ repId, customerId }: { repId: string; customerId?: string }) {
  const query = usePreferredTime({ repId, customerId });
  if (query.isPending) return <Spinner />;
  if (query.isError)
    return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const data = query.data;
  if (!data.enoughData)
    return (
      <EmptyState
        icon={Clock}
        title="Not enough orders yet"
        message="At least 3 completed orders are needed to show buying times."
      />
    );

  const buckets = [
    { label: "Morning", hint: "06–12", value: data.buckets.morning },
    { label: "Afternoon", hint: "12–17", value: data.buckets.afternoon },
    { label: "Evening", hint: "17–21", value: data.buckets.evening },
    { label: "Night", hint: "21–06", value: data.buckets.night },
  ];
  return (
    <div className="grid gap-5">
      <div className="rounded-xl bg-secondary p-4">
        <p className="text-sm text-primary-dark">Busiest two-hour window</p>
        <p className="text-2xl font-extrabold">{data.topWindow.label}</p>
        <p className="text-xs text-muted-foreground">
          {formatNumber(data.topWindow.orders)} of {formatNumber(data.sampleSize)} orders
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {buckets.map((bucket) => (
          <div key={bucket.label} className="rounded-xl border p-3">
            <p className="text-xs text-muted-foreground">
              {bucket.label} · {bucket.hint}
            </p>
            <p className="text-lg font-bold">{formatNumber(bucket.value)}</p>
          </div>
        ))}
      </div>
      <div className="h-44" role="img" aria-label="Orders by hour of day">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data.hours.map((row) => ({
              label: String(row.hour).padStart(2, "0"),
              orders: row.orders,
            }))}
          >
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "#6b7280" }}
              axisLine={false}
              tickLine={false}
              interval={2}
            />
            <Tooltip
              formatter={(value) => [`${value} orders`, ""]}
              labelFormatter={(label) => `${label}:00`}
            />
            <Bar dataKey="orders" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
