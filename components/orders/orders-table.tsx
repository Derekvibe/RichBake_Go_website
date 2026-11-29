"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import {
  DateRange,
  FilterBar,
  NativeSelect,
  SearchInput,
  useDebouncedValue,
} from "@/components/common/fields";
import { Pagination } from "@/components/common/pagination";
import { TableBodyState } from "@/components/common/states";
import { OrderStatusPill } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiListAll, errorMessage } from "@/lib/api/client";
import { useAllReps, useOrders } from "@/lib/api/queries";
import { csvNaira, downloadCsv } from "@/lib/csv";
import { isoRange } from "@/lib/dates";
import { formatDateTime, formatNaira, formatNumber, PAYMENT_LABELS } from "@/lib/format";
import type { Order } from "@/lib/types";

/**
 * Searchable order list. `repId` / `customerId` pin the table to one rep or customer (detail
 * pages); otherwise the admin can filter by rep.
 */
export function OrdersTable({
  repId,
  customerId,
  compact,
}: {
  repId?: string;
  customerId?: string;
  compact?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [rep, setRep] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(compact ? 10 : 20);
  const q = useDebouncedValue(search.trim());
  const reps = useAllReps();

  const filters = {
    q: q || undefined,
    status: status || undefined,
    repId: repId ?? (rep || undefined),
    customerId,
    ...isoRange(range.from, range.to),
  };
  const orders = useOrders({ ...filters, page, limit });
  const showRep = !repId;
  const showCustomer = !customerId;
  const columns = 6 + (showRep ? 1 : 0) + (showCustomer ? 1 : 0);

  const update =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  async function exportCsv() {
    try {
      const rows = await apiListAll<Order>("/orders", filters);
      downloadCsv(
        "richbake-orders",
        [
          "Order no.",
          "Receipt no.",
          "Placed",
          "Status",
          "Rep",
          "Rep code",
          "Customer",
          "Customer phone",
          "Payment",
          "Items",
          "Units",
          "Total (NGN)",
          "Note",
          "Cancelled",
          "Cancel reason",
        ],
        rows.map((order) => [
          order.orderNo,
          order.receiptNo,
          formatDateTime(order.placedAt),
          order.status,
          order.repId?.name,
          order.repId?.repCode,
          order.customerId?.name,
          order.customerId?.phone,
          PAYMENT_LABELS[order.paymentMethod],
          order.items.map((item) => `${item.qty} × ${item.name}`).join("; "),
          order.items.reduce((sum, item) => sum + item.qty, 0),
          csvNaira(order.total),
          order.note,
          order.cancelledAt ? formatDateTime(order.cancelledAt) : "",
          order.cancelReason,
        ])
      );
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <>
      <FilterBar>
        <SearchInput
          value={search}
          onChange={update(setSearch)}
          placeholder="Order no., receipt no. or customer"
        />
        <NativeSelect
          value={status}
          onChange={(event) => update(setStatus)(event.target.value)}
          aria-label="Status"
          className="sm:w-40"
        >
          <option value="">All statuses</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </NativeSelect>
        {showRep ? (
          <NativeSelect
            value={rep}
            onChange={(event) => update(setRep)(event.target.value)}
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
        ) : null}
        <DateRange from={range.from} to={range.to} onChange={update(setRange)} />
        <Button variant="outline" onClick={exportCsv} className="sm:ml-auto">
          <Download /> Export
        </Button>
      </FilterBar>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Order</TableHead>
            <TableHead>Placed</TableHead>
            {showRep ? <TableHead>Rep</TableHead> : null}
            {showCustomer ? <TableHead>Customer</TableHead> : null}
            <TableHead>Payment</TableHead>
            <TableHead className="text-right">Units</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableBodyState
            columns={columns}
            isLoading={orders.isPending}
            error={orders.error}
            onRetry={() => orders.refetch()}
            isEmpty={!orders.data?.items.length}
            empty={{
              title: "No orders found",
              message: "Orders placed in RichBake Go appear here.",
            }}
          >
            {orders.data?.items.map((order) => (
              <TableRow key={order.id}>
                <TableCell>
                  <Link
                    href={`/orders/${order.id}`}
                    className="block font-semibold hover:text-primary"
                  >
                    {order.orderNo}
                  </Link>
                  <span className="text-xs text-muted-foreground">Receipt {order.receiptNo}</span>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDateTime(order.placedAt)}
                </TableCell>
                {showRep ? (
                  <TableCell>
                    {order.repId ? (
                      <Link href={`/reps/${order.repId.id}`} className="hover:text-primary">
                        {order.repId.name}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                ) : null}
                {showCustomer ? (
                  <TableCell>
                    {order.customerId ? (
                      <Link
                        href={`/customers/${order.customerId.id}`}
                        className="hover:text-primary"
                      >
                        {order.customerId.name}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                ) : null}
                <TableCell>{PAYMENT_LABELS[order.paymentMethod]}</TableCell>
                <TableCell className="text-right">
                  {formatNumber(order.items.reduce((sum, item) => sum + item.qty, 0))}
                </TableCell>
                <TableCell className="text-right font-semibold">
                  {formatNaira(order.total)}
                </TableCell>
                <TableCell>
                  <OrderStatusPill status={order.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBodyState>
        </TableBody>
      </Table>
      <Pagination
        meta={orders.data?.meta}
        onPageChange={setPage}
        onPageSizeChange={update(setLimit)}
      />
    </>
  );
}
