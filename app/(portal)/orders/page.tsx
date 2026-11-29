"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { DateRange, FilterBar, NativeSelect } from "@/components/common/fields";
import { PageHeader, Panel } from "@/components/common/page-header";
import { Pagination } from "@/components/common/pagination";
import { TableBodyState } from "@/components/common/states";
import { OrdersTable } from "@/components/orders/orders-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAllReps, useCancelledOrders } from "@/lib/api/queries";
import { isoRange } from "@/lib/dates";
import { formatDateTime, formatNaira } from "@/lib/format";

function OrdersView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = params.get("tab") === "cancelled" ? "cancelled" : "all";

  return (
    <>
      <PageHeader
        title="Orders"
        description="Every sale recorded by reps in RichBake Go. Open an order to view its receipt or cancel it."
      />
      <Tabs
        value={tab}
        onValueChange={(value) =>
          router.replace(value === "all" ? pathname : `${pathname}?tab=${value}`)
        }
      >
        <TabsList>
          <TabsTrigger value="all">All orders</TabsTrigger>
          <TabsTrigger value="cancelled">Cancellations</TabsTrigger>
        </TabsList>
        <TabsContent value="all">
          <Panel>
            <OrdersTable />
          </Panel>
        </TabsContent>
        <TabsContent value="cancelled">
          <Panel>
            <CancelledOrders />
          </Panel>
        </TabsContent>
      </Tabs>
    </>
  );
}

function CancelledOrders() {
  const [rep, setRep] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const reps = useAllReps();
  const orders = useCancelledOrders({
    repId: rep || undefined,
    ...isoRange(range.from, range.to),
    page,
    limit: 20,
  });

  return (
    <>
      <FilterBar>
        <NativeSelect
          value={rep}
          onChange={(event) => (setRep(event.target.value), setPage(1))}
          aria-label="Sales rep"
          className="sm:w-48"
        >
          <option value="">All reps</option>
          {(reps.data ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({item.repCode})
            </option>
          ))}
        </NativeSelect>
        <DateRange
          from={range.from}
          to={range.to}
          onChange={(value) => (setRange(value), setPage(1))}
        />
        <p className="text-xs text-muted-foreground sm:ml-auto">
          Dates filter by when the order was cancelled.
        </p>
      </FilterBar>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Order</TableHead>
            <TableHead>Cancelled</TableHead>
            <TableHead>By</TableHead>
            <TableHead>Reason</TableHead>
            <TableHead>Rep</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead className="text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableBodyState
            columns={7}
            isLoading={orders.isPending}
            error={orders.error}
            onRetry={() => orders.refetch()}
            isEmpty={!orders.data?.items.length}
            empty={{
              title: "No cancellations",
              message: "Cancelled orders appear here with their reason.",
            }}
          >
            {orders.data?.items.map((order) => {
              const by = typeof order.cancelledBy === "object" ? order.cancelledBy : null;
              return (
                <TableRow key={order.id}>
                  <TableCell>
                    <Link href={`/orders/${order.id}`} className="font-semibold hover:text-primary">
                      {order.orderNo}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDateTime(order.cancelledAt)}
                  </TableCell>
                  <TableCell>
                    {by?.name ?? "—"}
                    {by?.role ? (
                      <span className="block text-xs text-muted-foreground">
                        {by.role === "admin" ? "Administrator" : "Sales rep"}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="max-w-64 truncate" title={order.cancelReason}>
                    {order.cancelReason}
                  </TableCell>
                  <TableCell>{order.repId?.name}</TableCell>
                  <TableCell>{order.customerId?.name}</TableCell>
                  <TableCell className="text-right font-semibold text-destructive">
                    {formatNaira(order.total)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBodyState>
        </TableBody>
      </Table>
      <Pagination meta={orders.data?.meta} onPageChange={setPage} />
    </>
  );
}

export default function OrdersPage() {
  return (
    <Suspense>
      <OrdersView />
    </Suspense>
  );
}
