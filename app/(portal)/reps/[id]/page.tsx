"use client";

import {
  Ban,
  CalendarDays,
  KeyRound,
  Package,
  Pencil,
  ShoppingBag,
  Trash2,
  UserCheck,
  UserRound,
  Wallet,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { RankBars, RevenueChart } from "@/components/charts/revenue-chart";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { PageHeader, Panel } from "@/components/common/page-header";
import { StatCard, StatGrid } from "@/components/common/stat-card";
import { EmptyState, ErrorState, Spinner } from "@/components/common/states";
import { ActivePill, Pill } from "@/components/common/status-badge";
import { CustomersTable } from "@/components/customers/customers-table";
import { OrdersTable } from "@/components/orders/orders-table";
import { ReceiptBooksTable } from "@/components/receipt-books/books-table";
import { PeriodPicker, periodParams, type PeriodValue } from "@/components/reports/period-picker";
import { PreferredTimePanel } from "@/components/reports/preferred-time";
import {
  CredentialsDialog,
  RepFormDialog,
  ResetPasswordDialog,
} from "@/components/reps/rep-dialogs";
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
import { apiSend, errorMessage } from "@/lib/api/client";
import { useAction, useRep, useRepSales, useRepStock } from "@/lib/api/queries";
import { seriesLabel } from "@/lib/dates";
import { formatDate, formatDateTime, formatNaira, formatNumber } from "@/lib/format";

export default function RepDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const rep = useRep(id);
  const [editing, setEditing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [credentials, setCredentials] = useState<{
    name: string;
    phone: string;
    repCode?: string;
    password: string;
  } | null>(null);

  const toggleStatus = useAction(
    (isActive: boolean) => apiSend("PATCH", `/users/${id}/status`, { isActive }),
    {
      invalidate: ["reps", "dashboard"],
      success: (_result, isActive) =>
        isActive ? "The rep can sign in again" : "The rep has been deactivated and signed out",
      onSuccess: () => setConfirmStatus(false),
    }
  );
  const remove = useAction(() => apiSend("DELETE", `/users/${id}`), {
    invalidate: ["reps", "dashboard"],
    success: "Rep deleted",
    onSuccess: () => router.replace("/reps"),
  });

  if (rep.isPending) return <Spinner />;
  if (rep.isError)
    return (
      <Panel>
        <ErrorState message={errorMessage(rep.error)} onRetry={() => rep.refetch()} />
      </Panel>
    );
  const data = rep.data;

  return (
    <>
      <PageHeader
        back={{ href: "/reps", label: "Sales reps" }}
        title={data.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{data.repCode}</span>·<span>{data.phone}</span>
            {data.area ? (
              <>
                ·<span>{data.area}</span>
              </>
            ) : null}
            <ActivePill active={data.isActive} />
            {data.mustChangePassword ? <Pill tone="warning">Temporary password</Pill> : null}
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Edit
            </Button>
            <Button variant="outline" onClick={() => setResetting(true)}>
              <KeyRound /> Reset password
            </Button>
            <Button
              variant={data.isActive ? "outline" : "default"}
              onClick={() => setConfirmStatus(true)}
            >
              {data.isActive ? <Ban /> : <UserCheck />}{" "}
              {data.isActive ? "Deactivate" : "Reactivate"}
            </Button>
            <Button
              variant="ghost"
              className="text-destructive hover:bg-destructive-soft hover:text-destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 /> Delete
            </Button>
          </>
        }
      />

      <StatGrid className="xl:grid-cols-5">
        <StatCard
          label="Revenue today"
          value={formatNaira(data.summary.todayRevenue)}
          hint={`${formatNumber(data.summary.todayOrders)} orders`}
          icon={Wallet}
        />
        <StatCard
          label="This week"
          value={formatNaira(data.summary.weekRevenue)}
          icon={CalendarDays}
          tone="success"
        />
        <StatCard
          label="This month"
          value={formatNaira(data.summary.monthRevenue)}
          icon={ShoppingBag}
          tone="success"
        />
        <StatCard
          label="Stock on hand"
          value={formatNumber(data.summary.stockUnits)}
          hint="units"
          icon={Package}
          tone="warning"
        />
        <StatCard
          label="Customers"
          value={formatNumber(data.customerCount)}
          hint={`Last order ${data.summary.lastOrderAt ? formatDateTime(data.summary.lastOrderAt) : "—"}`}
          icon={UserRound}
          tone="muted"
        />
      </StatGrid>

      <Tabs defaultValue="sales" className="mt-6">
        <TabsList className="flex-wrap">
          <TabsTrigger value="sales">Sales</TabsTrigger>
          <TabsTrigger value="stock">Stock</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="customers">Customers</TabsTrigger>
          <TabsTrigger value="books">Receipt books</TabsTrigger>
          <TabsTrigger value="times">Best times</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>
        <TabsContent value="sales">
          <RepSales repId={id} />
        </TabsContent>
        <TabsContent value="stock">
          <RepStock repId={id} />
        </TabsContent>
        <TabsContent value="orders">
          <Panel>
            <OrdersTable repId={id} />
          </Panel>
        </TabsContent>
        <TabsContent value="customers">
          <Panel>
            <CustomersTable repId={id} />
          </Panel>
        </TabsContent>
        <TabsContent value="books">
          <Panel>
            <ReceiptBooksTable repId={id} />
          </Panel>
        </TabsContent>
        <TabsContent value="times">
          <Panel
            title="When this rep's customers buy"
            description="Completed orders by Lagos hour, all time"
          >
            <div className="p-5">
              <PreferredTimePanel repId={id} />
            </div>
          </Panel>
        </TabsContent>
        <TabsContent value="profile">
          <Panel>
            <dl className="grid gap-x-8 gap-y-4 p-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Rep code", data.repCode],
                ["Phone", data.phone],
                ["Area", data.area],
                ["Vehicle reg.", data.vehicleReg],
                ["Driver name", data.driverName],
                ["Account created", formatDate(data.createdAt)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {label}
                  </dt>
                  <dd className="mt-1 font-medium">{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </TabsContent>
      </Tabs>

      <RepFormDialog open={editing} onOpenChange={setEditing} rep={data} />
      <ResetPasswordDialog
        rep={data}
        open={resetting}
        onOpenChange={setResetting}
        onReset={(password) =>
          setCredentials({ name: data.name, phone: data.phone, repCode: data.repCode, password })
        }
      />
      <CredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />
      <ConfirmDialog
        open={confirmStatus}
        onOpenChange={setConfirmStatus}
        title={data.isActive ? `Deactivate ${data.name}?` : `Reactivate ${data.name}?`}
        description={
          data.isActive
            ? "The rep is signed out of RichBake Go immediately and cannot sign in. Sales, customers and receipt books are kept. Stock they hold is not returned automatically — use Inventory → Return to warehouse."
            : "The rep will be able to sign in to RichBake Go again."
        }
        confirmLabel={data.isActive ? "Deactivate" : "Reactivate"}
        destructive={data.isActive}
        pending={toggleStatus.isPending}
        onConfirm={() => toggleStatus.mutate(!data.isActive)}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${data.name}?`}
        description="This permanently removes the rep account. It is only possible for reps with no orders, customers, stock or receipt books; reps with history must be deactivated instead so RichBake's records stay complete."
        confirmLabel="Delete permanently"
        destructive
        pending={remove.isPending}
        onConfirm={() => remove.mutate(undefined)}
      />
    </>
  );
}

function RepSales({ repId }: { repId: string }) {
  const [period, setPeriod] = useState<PeriodValue>({ period: "month", from: "", to: "" });
  const report = useRepSales(repId, periodParams(period));
  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Panel
        title="Revenue"
        actions={<PeriodPicker value={period} onChange={setPeriod} />}
        className="xl:col-span-2"
      >
        <div className="p-5">
          {report.isPending ? (
            <Spinner />
          ) : report.isError ? (
            <ErrorState message={errorMessage(report.error)} onRetry={() => report.refetch()} />
          ) : (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Revenue", formatNaira(report.data.totals.revenue)],
                  ["Orders", formatNumber(report.data.totals.orders)],
                  ["Units", formatNumber(report.data.totals.units)],
                  ["Cancelled", formatNumber(report.data.totals.cancelledOrders)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-muted p-3">
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="font-bold">{value}</p>
                  </div>
                ))}
              </div>
              <RevenueChart
                data={report.data.series.map((point) => ({
                  label: seriesLabel(point.key, report.data.period.groupBy),
                  revenue: point.revenue,
                  orders: point.orders,
                }))}
              />
            </>
          )}
        </div>
      </Panel>
      <Panel title="By product">
        <div className="p-5">
          {report.data?.byProduct.length ? (
            <RankBars
              rows={report.data.byProduct.slice(0, 8).map((row) => ({
                label: row.name,
                value: row.revenue,
                caption: `${formatNumber(row.units)} units`,
              }))}
            />
          ) : report.isPending ? (
            <Spinner />
          ) : (
            <EmptyState title="No sales in this period" icon={ShoppingBag} />
          )}
        </div>
      </Panel>
    </div>
  );
}

function RepStock({ repId }: { repId: string }) {
  const stock = useRepStock(repId);
  return (
    <Panel
      title="Stock held by this rep"
      description={stock.data ? `${formatNumber(stock.data.totalUnits)} units in total` : undefined}
    >
      {stock.isPending ? (
        <div className="p-5">
          <Spinner />
        </div>
      ) : stock.isError ? (
        <ErrorState message={errorMessage(stock.error)} onRetry={() => stock.refetch()} />
      ) : !stock.data.items.length ? (
        <EmptyState
          title="No stock issued"
          message="Issue stock from Inventory to let this rep sell."
          icon={Package}
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Unit price</TableHead>
              <TableHead className="text-right">Quantity</TableHead>
              <TableHead className="text-right">Value</TableHead>
              <TableHead>Level</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {stock.data.items.map((item) => (
              <TableRow key={item.productId}>
                <TableCell className="font-medium">{item.name}</TableCell>
                <TableCell className="text-right">{formatNaira(item.unitPrice)}</TableCell>
                <TableCell className="text-right font-semibold">
                  {formatNumber(item.quantity)}
                </TableCell>
                <TableCell className="text-right">
                  {formatNaira(item.unitPrice * item.quantity)}
                </TableCell>
                <TableCell>
                  {item.isLow ? (
                    <Pill tone="warning">Low (≤ {item.lowStockThreshold})</Pill>
                  ) : (
                    <Pill tone="success">OK</Pill>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}
