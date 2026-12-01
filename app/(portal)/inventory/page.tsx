"use client";

import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  ImageIcon,
  Package,
  PackagePlus,
  SlidersHorizontal,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PageHeader, Panel } from "@/components/common/page-header";
import { StatCard, StatGrid } from "@/components/common/stat-card";
import { EmptyState, ErrorState, Spinner, TableBodyState } from "@/components/common/states";
import { ActivePill, Pill } from "@/components/common/status-badge";
import { MovementsTable } from "@/components/inventory/movements-table";
import { StockActionDialog, type StockAction } from "@/components/inventory/stock-action-dialog";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { errorMessage } from "@/lib/api/client";
import { useLowStock, useStockOverview, useWarehouse } from "@/lib/api/queries";
import { formatNumber } from "@/lib/format";

const TABS = ["warehouse", "by-rep", "low", "movements"] as const;

function InventoryView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const requested = params.get("tab");
  const tab = TABS.includes(requested as (typeof TABS)[number]) ? requested! : "warehouse";
  const [action, setAction] = useState<StockAction | null>(null);
  const warehouse = useWarehouse();
  const low = useLowStock();

  const active = (warehouse.data ?? []).filter((row) => row.isActive);
  const totalUnits = active.reduce((sum, row) => sum + row.warehouseStock, 0);

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Warehouse levels, stock held by reps and the full record of every stock movement."
        actions={
          <>
            <Button onClick={() => setAction("restock")}>
              <PackagePlus /> Restock
            </Button>
            <Button variant="outline" onClick={() => setAction("issue")}>
              <ArrowUpFromLine /> Issue to rep
            </Button>
            <Button variant="outline" onClick={() => setAction("return")}>
              <ArrowDownToLine /> Return
            </Button>
            <Button variant="outline" onClick={() => setAction("adjust")}>
              <SlidersHorizontal /> Adjust
            </Button>
          </>
        }
      />

      <StatGrid className="mb-6 xl:grid-cols-3">
        <StatCard
          label="Units in warehouse"
          value={formatNumber(totalUnits)}
          hint={`${formatNumber(active.length)} products on sale`}
          icon={Package}
          loading={warehouse.isPending}
        />
        <StatCard
          label="Low in warehouse"
          value={formatNumber(low.data?.warehouse.length)}
          icon={AlertTriangle}
          tone={low.data?.warehouse.length ? "danger" : "muted"}
          loading={low.isPending}
        />
        <StatCard
          label="Low with reps"
          value={formatNumber(low.data?.reps.length)}
          hint="Product lines at or below threshold"
          icon={Truck}
          tone={low.data?.reps.length ? "warning" : "muted"}
          loading={low.isPending}
        />
      </StatGrid>

      <Tabs
        value={tab}
        onValueChange={(value) =>
          router.replace(value === "warehouse" ? pathname : `${pathname}?tab=${value}`)
        }
      >
        <TabsList>
          <TabsTrigger value="warehouse">Warehouse</TabsTrigger>
          <TabsTrigger value="by-rep">Stock by rep</TabsTrigger>
          <TabsTrigger value="low">Low stock</TabsTrigger>
          <TabsTrigger value="movements">Movements</TabsTrigger>
        </TabsList>

        <TabsContent value="warehouse">
          <Panel>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">In warehouse</TableHead>
                  <TableHead className="text-right">Alert at</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableBodyState
                  columns={5}
                  isLoading={warehouse.isPending}
                  error={warehouse.error}
                  onRetry={() => warehouse.refetch()}
                  isEmpty={!warehouse.data?.length}
                  empty={{
                    title: "No products yet",
                    message: "Add products before recording stock.",
                  }}
                >
                  {warehouse.data?.map((row) => (
                    <TableRow key={row.productId}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {row.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- Cloudinary already serves resized images
                            <img
                              src={row.imageUrl}
                              alt=""
                              className="size-9 rounded-lg border object-cover"
                            />
                          ) : (
                            <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                              <ImageIcon className="size-4" aria-hidden />
                            </span>
                          )}
                          <span className="font-medium">{row.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatNumber(row.warehouseStock)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatNumber(row.lowStockThreshold)}
                      </TableCell>
                      <TableCell>
                        {row.isLow ? (
                          <Pill tone="danger">Low</Pill>
                        ) : (
                          <Pill tone="success">OK</Pill>
                        )}
                      </TableCell>
                      <TableCell>
                        <ActivePill active={row.isActive} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBodyState>
              </TableBody>
            </Table>
          </Panel>
        </TabsContent>

        <TabsContent value="by-rep">
          <Panel
            title="Where all stock is"
            description="Units in the warehouse and with each sales rep. Reps only ever see their own numbers."
          >
            <StockByRep />
          </Panel>
        </TabsContent>

        <TabsContent value="low">
          {low.isPending ? (
            <Spinner />
          ) : low.isError ? (
            <Panel>
              <ErrorState message={errorMessage(low.error)} onRetry={() => low.refetch()} />
            </Panel>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <Panel title="Warehouse" description="Products on sale at or below their alert level">
                {low.data.warehouse.length ? (
                  <Table>
                    <TableBody>
                      {low.data.warehouse.map((row) => (
                        <TableRow key={row.productId}>
                          <TableCell className="font-medium">{row.name}</TableCell>
                          <TableCell className="text-right">
                            <Pill tone="danger">
                              {formatNumber(row.warehouseStock)} / alert at{" "}
                              {formatNumber(row.threshold)}
                            </Pill>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <EmptyState title="Warehouse levels are healthy" icon={Package} />
                )}
              </Panel>
              <Panel title="Sales reps" description="Active reps running low on a product">
                {low.data.reps.length ? (
                  <Table>
                    <TableBody>
                      {low.data.reps.map((row) => (
                        <TableRow key={`${row.rep.id}-${row.product.id}`}>
                          <TableCell>
                            <Link
                              href={`/reps/${row.rep.id}`}
                              className="font-medium hover:text-primary"
                            >
                              {row.rep.name}
                            </Link>
                            <span className="block text-xs text-muted-foreground">
                              {row.product.name}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <Pill tone="warning">{formatNumber(row.quantity)} left</Pill>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <EmptyState title="No rep is running low" icon={Truck} />
                )}
              </Panel>
            </div>
          )}
        </TabsContent>

        <TabsContent value="movements">
          <Panel>
            <MovementsTable />
          </Panel>
        </TabsContent>
      </Tabs>

      <StockActionDialog action={action} onClose={() => setAction(null)} />
    </>
  );
}

/** Product × (warehouse, each rep) table, with totals. Scrolls sideways when there are many reps. */
function StockByRep() {
  const overview = useStockOverview();
  const reps = overview.data?.reps ?? [];
  const items = overview.data?.items ?? [];
  const columns = reps.length + 4;
  const repTotals = reps.map((rep) =>
    items.reduce((sum, item) => sum + (item.byRep[rep.id] ?? 0), 0)
  );
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="sticky left-0 z-10 bg-card">Product</TableHead>
          <TableHead className="text-right">Warehouse</TableHead>
          {reps.map((rep) => (
            <TableHead key={rep.id} className="text-right">
              <Link href={`/reps/${rep.id}`} className="hover:text-primary">
                {rep.name}
              </Link>
              <span className="block text-[11px] font-normal text-muted-foreground">
                {rep.repCode}
                {rep.isActive ? "" : " · switched off"}
              </span>
            </TableHead>
          ))}
          <TableHead className="text-right">With reps</TableHead>
          <TableHead className="text-right">Total</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableBodyState
          columns={columns}
          isLoading={overview.isPending}
          error={overview.error}
          onRetry={() => overview.refetch()}
          isEmpty={!items.length}
          empty={{
            title: "No products yet",
            message: "Add products and restock the warehouse first.",
          }}
        >
          {items.map((item) => (
            <TableRow key={item.productId}>
              <TableCell className="sticky left-0 z-10 bg-card font-medium">
                {item.name}
                {item.isActive ? null : (
                  <span className="block text-xs text-muted-foreground">Switched off</span>
                )}
              </TableCell>
              <TableCell className="text-right">
                {item.warehouse <= item.lowStockThreshold ? (
                  <Pill tone={item.warehouse === 0 ? "danger" : "warning"}>
                    {formatNumber(item.warehouse)}
                  </Pill>
                ) : (
                  <span className="font-semibold">{formatNumber(item.warehouse)}</span>
                )}
              </TableCell>
              {reps.map((rep) => (
                <TableCell key={rep.id} className="text-right">
                  {item.byRep[rep.id] ? (
                    formatNumber(item.byRep[rep.id])
                  ) : (
                    <span className="text-muted-foreground">–</span>
                  )}
                </TableCell>
              ))}
              <TableCell className="text-right">{formatNumber(item.withReps)}</TableCell>
              <TableCell className="text-right font-bold">{formatNumber(item.total)}</TableCell>
            </TableRow>
          ))}
          {items.length ? (
            <TableRow className="bg-muted/40 font-semibold">
              <TableCell className="sticky left-0 z-10 bg-muted">Total</TableCell>
              <TableCell className="text-right">
                {formatNumber(items.reduce((sum, item) => sum + item.warehouse, 0))}
              </TableCell>
              {repTotals.map((total, index) => (
                <TableCell key={reps[index].id} className="text-right">
                  {formatNumber(total)}
                </TableCell>
              ))}
              <TableCell className="text-right">
                {formatNumber(items.reduce((sum, item) => sum + item.withReps, 0))}
              </TableCell>
              <TableCell className="text-right">
                {formatNumber(items.reduce((sum, item) => sum + item.total, 0))}
              </TableCell>
            </TableRow>
          ) : null}
        </TableBodyState>
      </TableBody>
    </Table>
  );
}

export default function InventoryPage() {
  return (
    <Suspense>
      <InventoryView />
    </Suspense>
  );
}
