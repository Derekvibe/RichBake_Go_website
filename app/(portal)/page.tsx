"use client";

import {
  AlertTriangle,
  Ban,
  Package,
  ShoppingBag,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { RankBars, RevenueChart } from "@/components/charts/revenue-chart";
import { PageHeader, Panel } from "@/components/common/page-header";
import { StatCard, StatGrid } from "@/components/common/stat-card";
import { EmptyState, ErrorState, Spinner } from "@/components/common/states";
import { Pill } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/layout/session";
import { errorMessage } from "@/lib/api/client";
import { useDashboard, useLeaderboard, useLowStock, useTopProducts } from "@/lib/api/queries";
import { seriesLabel } from "@/lib/dates";
import { formatDateTime, formatNaira, formatNumber, formatRelative } from "@/lib/format";

export default function DashboardPage() {
  const { me } = useSession();
  const dashboard = useDashboard();
  const lowStock = useLowStock();
  const leaderboard = useLeaderboard({ period: "today", limit: 5 });
  const topProducts = useTopProducts({ period: "today", limit: 5 });
  const data = dashboard.data;
  const lowCount = (lowStock.data?.warehouse.length ?? 0) + (lowStock.data?.reps.length ?? 0);

  return (
    <>
      <PageHeader
        title={`Good day, ${me.name.split(" ")[0]}`}
        description={
          <>
            Today&apos;s RichBake activity. Figures update every minute
            {dashboard.dataUpdatedAt
              ? ` · last updated ${formatRelative(new Date(dashboard.dataUpdatedAt))}`
              : ""}
            .
          </>
        }
        actions={
          <Button asChild>
            <Link href="/reports">Open reports</Link>
          </Button>
        }
      />

      {dashboard.isError ? (
        <Panel>
          <ErrorState message={errorMessage(dashboard.error)} onRetry={() => dashboard.refetch()} />
        </Panel>
      ) : (
        <>
          <StatGrid>
            <StatCard
              label="Revenue today"
              value={formatNaira(data?.today.revenue)}
              icon={Wallet}
              loading={dashboard.isPending}
              href="/orders"
            />
            <StatCard
              label="Orders today"
              value={formatNumber(data?.today.orders)}
              hint={`${formatNumber(data?.today.units)} units sold`}
              icon={ShoppingBag}
              tone="success"
              loading={dashboard.isPending}
              href="/orders"
            />
            <StatCard
              label="Cancelled today"
              value={formatNumber(data?.today.cancelledOrders)}
              icon={Ban}
              tone={data?.today.cancelledOrders ? "warning" : "muted"}
              loading={dashboard.isPending}
              href="/orders?tab=cancelled"
            />
            <StatCard
              label="Active sales reps"
              value={formatNumber(data?.today.activeReps)}
              icon={Users}
              tone="brand"
              loading={dashboard.isPending}
              href="/reps"
            />
          </StatGrid>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Panel
              title="Revenue, last 7 days"
              description="Completed orders per Lagos business day"
              className="xl:col-span-2"
            >
              <div className="p-5">
                {dashboard.isPending ? (
                  <Spinner />
                ) : (
                  <RevenueChart
                    data={(data?.trend ?? []).map((point) => ({
                      label: seriesLabel(point.date, "day"),
                      revenue: point.revenue,
                      orders: point.orders,
                    }))}
                  />
                )}
              </div>
            </Panel>

            <Panel title="Top rep today" description="By completed revenue">
              <div className="p-5">
                {dashboard.isPending ? (
                  <Spinner />
                ) : data?.topRepToday ? (
                  <Link
                    href={`/reps/${data.topRepToday.rep.id}`}
                    className="flex items-center gap-4 rounded-xl bg-secondary p-4 hover:bg-secondary/80"
                  >
                    <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Trophy className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{data.topRepToday.rep.name}</span>
                      <span className="block text-sm text-primary-dark">
                        {formatNaira(data.topRepToday.revenue)}
                      </span>
                    </span>
                  </Link>
                ) : (
                  <EmptyState title="No sales yet today" icon={TrendingUp} />
                )}
                {leaderboard.data?.items.length ? (
                  <ol className="mt-4 grid gap-2 text-sm">
                    {leaderboard.data.items.map((row) => (
                      <li key={row.rep.id} className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="w-5 text-xs font-bold text-muted-foreground">
                            {row.rank}
                          </span>
                          <Link
                            href={`/reps/${row.rep.id}`}
                            className="truncate hover:text-primary"
                          >
                            {row.rep.name}
                          </Link>
                        </span>
                        <span className="shrink-0 font-semibold">{formatNaira(row.revenue)}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
              </div>
            </Panel>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Panel
              title="Stock alerts"
              description="At or below the low-stock threshold"
              actions={
                <Button asChild variant="outline" size="sm">
                  <Link href="/inventory?tab=low">View all</Link>
                </Button>
              }
            >
              <div className="p-5">
                {lowStock.isPending ? (
                  <Spinner />
                ) : lowStock.isError ? (
                  <ErrorState
                    message={errorMessage(lowStock.error)}
                    onRetry={() => lowStock.refetch()}
                  />
                ) : !lowCount ? (
                  <EmptyState title="Stock levels are healthy" icon={Package} />
                ) : (
                  <ul className="grid gap-2 text-sm">
                    {lowStock.data!.warehouse.slice(0, 4).map((row) => (
                      <li
                        key={`w-${row.productId}`}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <AlertTriangle className="size-4 shrink-0 text-destructive" aria-hidden />
                          <span className="truncate">{row.name}</span>
                        </span>
                        <Pill tone="danger">Warehouse {formatNumber(row.warehouseStock)}</Pill>
                      </li>
                    ))}
                    {lowStock.data!.reps.slice(0, 4).map((row) => (
                      <li
                        key={`r-${row.rep.id}-${row.product.id}`}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="min-w-0 truncate">
                          {row.product.name} ·{" "}
                          <span className="text-muted-foreground">{row.rep.name}</span>
                        </span>
                        <Pill tone="warning">{formatNumber(row.quantity)} left</Pill>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>

            <Panel title="Best sellers today" description="Revenue by product">
              <div className="p-5">
                {topProducts.isPending ? (
                  <Spinner />
                ) : topProducts.data?.items.length ? (
                  <RankBars
                    rows={topProducts.data.items.map((row) => ({
                      label: row.name,
                      value: row.revenue,
                      caption: `${formatNumber(row.units)} units`,
                    }))}
                  />
                ) : (
                  <EmptyState title="No product sales yet today" icon={ShoppingBag} />
                )}
              </div>
            </Panel>

            <Panel
              title="Recent cancellations"
              actions={
                <Button asChild variant="outline" size="sm">
                  <Link href="/orders?tab=cancelled">View all</Link>
                </Button>
              }
            >
              <div className="p-5">
                {dashboard.isPending ? (
                  <Spinner />
                ) : data?.recentCancelled.length ? (
                  <ul className="grid gap-3 text-sm">
                    {data.recentCancelled.map((order) => (
                      <li key={order.id}>
                        <Link
                          href={`/orders/${order.id}`}
                          className="block rounded-lg p-2 -m-2 hover:bg-muted"
                        >
                          <span className="flex justify-between gap-2">
                            <span className="font-semibold">{order.orderNo}</span>
                            <span className="font-semibold text-destructive">
                              {formatNaira(order.total)}
                            </span>
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {order.repId?.name} · {order.customerId?.name} ·{" "}
                            {formatDateTime(order.cancelledAt)}
                          </span>
                          {order.cancelReason ? (
                            <span className="block truncate text-xs italic text-muted-foreground">
                              “{order.cancelReason}”
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="No cancellations" icon={Ban} />
                )}
              </div>
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
