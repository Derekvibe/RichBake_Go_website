"use client";

import { Ban, Download, Receipt, ShoppingBag, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { RankBars, RevenueChart } from "@/components/charts/revenue-chart";
import { NativeSelect } from "@/components/common/fields";
import { PageHeader, Panel } from "@/components/common/page-header";
import { StatCard, StatGrid } from "@/components/common/stat-card";
import { EmptyState, ErrorState, Spinner } from "@/components/common/states";
import {
  PeriodPicker,
  periodLabel,
  periodParams,
  type PeriodValue,
} from "@/components/reports/period-picker";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { errorMessage } from "@/lib/api/client";
import {
  useAllReps,
  useLeaderboard,
  useSalesOverview,
  useTopCustomers,
  useTopProducts,
} from "@/lib/api/queries";
import { csvNaira, downloadCsv } from "@/lib/csv";
import { seriesLabel } from "@/lib/dates";
import { formatDate, formatNaira, formatNumber } from "@/lib/format";
import type { GroupBy } from "@/lib/types";

type Metric = "revenue" | "orders" | "units";

export default function ReportsPage() {
  const [period, setPeriod] = useState<PeriodValue>({ period: "month", from: "", to: "" });
  const [groupBy, setGroupBy] = useState<GroupBy | "">("");
  const [area, setArea] = useState("");
  const [metric, setMetric] = useState<Metric>("revenue");
  const reps = useAllReps();
  const areas = useMemo(
    () =>
      [
        ...new Set(
          (reps.data ?? [])
            .map((rep) => rep.area)
            .filter((value): value is string => Boolean(value))
        ),
      ].sort(),
    [reps.data]
  );

  const base = { ...periodParams(period), area: area || undefined };
  const overview = useSalesOverview({ ...base, groupBy: groupBy || undefined });
  const leaderboard = useLeaderboard({ ...base, metric, limit: 20 });
  const products = useTopProducts({ ...periodParams(period), limit: 10 });
  const customers = useTopCustomers({ limit: 10 });
  const report = overview.data;
  const label = periodLabel(period);

  function exportReport() {
    if (!report) return;
    const rows: (string | number)[][] = [
      ["Summary", "Revenue (NGN)", csvNaira(report.totals.revenue)],
      ["Summary", "Orders", report.totals.orders],
      ["Summary", "Units", report.totals.units],
      ["Summary", "Cancelled orders", report.totals.cancelledOrders],
      ["Summary", "Average order (NGN)", csvNaira(report.totals.averageOrderValue)],
      ...report.series.map((point) => ["Trend", point.key, csvNaira(point.revenue), point.orders]),
      ...report.byProduct.map((row) => ["Product", row.name, csvNaira(row.revenue), row.units]),
      ...(leaderboard.data?.items ?? []).map((row) => [
        "Rep",
        `${row.rep.name} (${row.rep.repCode})`,
        csvNaira(row.revenue),
        row.orders,
        row.units,
      ]),
    ];
    downloadCsv(
      `richbake-sales-${report.period.from ?? "all"}-to-${report.period.to}${area ? `-${area}` : ""}`,
      ["Section", "Item", "Revenue / value", "Orders / units", "Units"],
      rows
    );
  }

  return (
    <>
      <PageHeader
        title="Reports"
        description={`Completed sales${area ? ` in ${area}` : ""} · ${label}${report?.period.from ? ` (${formatDate(report.period.from)} – ${formatDate(report.period.to)})` : ""}`}
        actions={
          <Button variant="outline" onClick={exportReport} disabled={!report}>
            <Download /> Export CSV
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-4 shadow-sm">
        <PeriodPicker value={period} onChange={setPeriod} />
        <NativeSelect
          value={groupBy}
          onChange={(event) => setGroupBy(event.target.value as GroupBy | "")}
          aria-label="Group by"
          className="w-36"
        >
          <option value="">Auto grouping</option>
          <option value="hour">By hour</option>
          <option value="day">By day</option>
          <option value="week">By week</option>
          <option value="month">By month</option>
        </NativeSelect>
        <NativeSelect
          value={area}
          onChange={(event) => setArea(event.target.value)}
          aria-label="Area"
          className="w-40"
        >
          <option value="">All areas</option>
          {areas.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </NativeSelect>
      </div>

      {overview.isError ? (
        <Panel>
          <ErrorState message={errorMessage(overview.error)} onRetry={() => overview.refetch()} />
        </Panel>
      ) : (
        <>
          <StatGrid className="xl:grid-cols-5">
            <StatCard
              label="Revenue"
              value={formatNaira(report?.totals.revenue)}
              icon={Wallet}
              loading={overview.isPending}
            />
            <StatCard
              label="Orders"
              value={formatNumber(report?.totals.orders)}
              icon={Receipt}
              tone="success"
              loading={overview.isPending}
            />
            <StatCard
              label="Units sold"
              value={formatNumber(report?.totals.units)}
              icon={ShoppingBag}
              tone="success"
              loading={overview.isPending}
            />
            <StatCard
              label="Average order"
              value={formatNaira(report?.totals.averageOrderValue)}
              icon={Wallet}
              tone="muted"
              loading={overview.isPending}
            />
            <StatCard
              label="Cancelled"
              value={formatNumber(report?.totals.cancelledOrders)}
              icon={Ban}
              tone={report?.totals.cancelledOrders ? "warning" : "muted"}
              loading={overview.isPending}
            />
          </StatGrid>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Panel title="Revenue trend" className="xl:col-span-2">
              <div className="p-5">
                {overview.isPending ? (
                  <Spinner />
                ) : report!.totals.orders ? (
                  <RevenueChart
                    height={300}
                    data={report!.series.map((point) => ({
                      label: seriesLabel(point.key, report!.period.groupBy),
                      revenue: point.revenue,
                      orders: point.orders,
                    }))}
                  />
                ) : (
                  <EmptyState title="No completed sales in this period" icon={Wallet} />
                )}
              </div>
            </Panel>
            <Panel
              title="Revenue by product"
              description={area ? "All areas — this ranking is not split by area" : undefined}
            >
              <div className="p-5">
                {products.isPending ? (
                  <Spinner />
                ) : products.data?.items.length ? (
                  <RankBars
                    rows={products.data.items.map((row) => ({
                      label: row.name,
                      value: row.revenue,
                      caption: `${formatNumber(row.units)} units`,
                    }))}
                  />
                ) : (
                  <EmptyState title="No product sales in this period" icon={ShoppingBag} />
                )}
              </div>
            </Panel>
          </div>
        </>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel
          title="Rep leaderboard"
          actions={
            <NativeSelect
              value={metric}
              onChange={(event) => setMetric(event.target.value as Metric)}
              aria-label="Rank by"
              className="w-36"
            >
              <option value="revenue">By revenue</option>
              <option value="orders">By orders</option>
              <option value="units">By units</option>
            </NativeSelect>
          }
        >
          {leaderboard.isPending ? (
            <div className="p-5">
              <Spinner />
            </div>
          ) : leaderboard.isError ? (
            <ErrorState
              message={errorMessage(leaderboard.error)}
              onRetry={() => leaderboard.refetch()}
            />
          ) : !leaderboard.data.items.length ? (
            <EmptyState title="No sales in this period" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Rep</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">Units</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaderboard.data.items.map((row) => (
                  <TableRow key={row.rep.id}>
                    <TableCell className="font-bold text-muted-foreground">{row.rank}</TableCell>
                    <TableCell>
                      <Link href={`/reps/${row.rep.id}`} className="font-medium hover:text-primary">
                        {row.rep.name}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{row.rep.repCode}</span>
                    </TableCell>
                    <TableCell className="text-right">{formatNumber(row.orders)}</TableCell>
                    <TableCell className="text-right">{formatNumber(row.units)}</TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatNaira(row.revenue)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>

        <Panel title="Best customers" description="All-time spend across all reps">
          {customers.isPending ? (
            <div className="p-5">
              <Spinner />
            </div>
          ) : customers.isError ? (
            <ErrorState
              message={errorMessage(customers.error)}
              onRetry={() => customers.refetch()}
            />
          ) : !customers.data.items.length ? (
            <EmptyState title="No customer orders yet" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Rep</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">Spent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.data.items.map((row) => (
                  <TableRow key={row.customer.id}>
                    <TableCell className="font-bold text-muted-foreground">{row.rank}</TableCell>
                    <TableCell>
                      <Link
                        href={`/customers/${row.customer.id}`}
                        className="font-medium hover:text-primary"
                      >
                        {row.customer.name}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        Last order {formatDate(row.lastOrderAt)}
                      </span>
                    </TableCell>
                    <TableCell>{row.rep?.name ?? "—"}</TableCell>
                    <TableCell className="text-right">{formatNumber(row.orders)}</TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatNaira(row.totalSpent)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      </div>
    </>
  );
}
