"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { DateRange, FilterBar, NativeSelect } from "@/components/common/fields";
import { Pagination } from "@/components/common/pagination";
import { TableBodyState } from "@/components/common/states";
import { Pill } from "@/components/common/status-badge";
import type { Tone } from "@/components/common/stat-card";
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
import { useAllReps, useMovements, useWarehouse } from "@/lib/api/queries";
import { downloadCsv } from "@/lib/csv";
import { isoRange } from "@/lib/dates";
import { formatDateTime, formatNumber, MOVEMENT_LABELS } from "@/lib/format";
import type { MovementType, StockMovement } from "@/lib/types";

const MOVEMENT_TONES: Record<MovementType, Tone> = {
  RESTOCK: "success",
  ISSUE_TO_REP: "brand",
  SALE: "muted",
  CANCEL_RETURN: "warning",
  RETURN_TO_WAREHOUSE: "brand",
  ADJUSTMENT: "danger",
};

/** Where the units moved from and to, for one movement. */
function flow(movement: StockMovement) {
  const rep = movement.repId?.name ?? "rep";
  switch (movement.type) {
    case "RESTOCK":
      return "Supplier → Warehouse";
    case "ISSUE_TO_REP":
      return `Warehouse → ${rep}`;
    case "SALE":
      return `${rep} → Customer`;
    case "CANCEL_RETURN":
      return `Customer → ${rep}`;
    case "RETURN_TO_WAREHOUSE":
      return `${rep} → Warehouse`;
    case "ADJUSTMENT":
      return movement.repId ? `${rep} stock` : "Warehouse stock";
  }
}

export function MovementsTable({ defaultType = "" }: { defaultType?: MovementType | "" }) {
  const [type, setType] = useState<string>(defaultType);
  const [rep, setRep] = useState("");
  const [product, setProduct] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const reps = useAllReps();
  const products = useWarehouse();
  const filters = {
    type: type || undefined,
    repId: rep || undefined,
    productId: product || undefined,
    ...isoRange(range.from, range.to),
  };
  const movements = useMovements({ ...filters, page, limit });

  const update =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  async function exportCsv() {
    try {
      const rows = await apiListAll<StockMovement>("/stock/movements", filters);
      downloadCsv(
        "richbake-stock-movements",
        ["Date", "Type", "Product", "Quantity", "Rep", "Rep code", "Performed by", "Note"],
        rows.map((row) => [
          formatDateTime(row.createdAt),
          MOVEMENT_LABELS[row.type],
          row.productId?.name,
          row.quantity,
          row.repId?.name,
          row.repId?.repCode,
          row.performedBy?.name,
          row.note,
        ])
      );
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <>
      <FilterBar>
        <NativeSelect
          value={type}
          onChange={(event) => update(setType)(event.target.value)}
          aria-label="Movement type"
          className="sm:w-52"
        >
          <option value="">All movements</option>
          {(Object.keys(MOVEMENT_LABELS) as MovementType[]).map((key) => (
            <option key={key} value={key}>
              {MOVEMENT_LABELS[key]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          value={product}
          onChange={(event) => update(setProduct)(event.target.value)}
          aria-label="Product"
          className="sm:w-44"
        >
          <option value="">All products</option>
          {(products.data ?? []).map((item) => (
            <option key={item.productId} value={item.productId}>
              {item.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          value={rep}
          onChange={(event) => update(setRep)(event.target.value)}
          aria-label="Sales rep"
          className="sm:w-44"
        >
          <option value="">All reps</option>
          {(reps.data ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </NativeSelect>
        <DateRange from={range.from} to={range.to} onChange={update(setRange)} />
        <Button variant="outline" onClick={exportCsv} className="sm:ml-auto">
          <Download /> Export
        </Button>
      </FilterBar>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Product</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead>Flow</TableHead>
            <TableHead>By</TableHead>
            <TableHead>Note</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableBodyState
            columns={7}
            isLoading={movements.isPending}
            error={movements.error}
            onRetry={() => movements.refetch()}
            isEmpty={!movements.data?.items.length}
            empty={{
              title: "No stock movements",
              message: "Restocks, issues, sales, returns and adjustments are recorded here.",
            }}
          >
            {movements.data?.items.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-nowrap">{formatDateTime(row.createdAt)}</TableCell>
                <TableCell>
                  <Pill tone={MOVEMENT_TONES[row.type]}>{MOVEMENT_LABELS[row.type]}</Pill>
                </TableCell>
                <TableCell className="font-medium">{row.productId?.name ?? "—"}</TableCell>
                <TableCell
                  className={`text-right font-semibold ${row.quantity < 0 ? "text-destructive" : ""}`}
                >
                  {row.type === "ADJUSTMENT" && row.quantity > 0 ? "+" : ""}
                  {formatNumber(row.quantity)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {row.repId ? (
                    <Link href={`/reps/${row.repId.id}`} className="hover:text-primary">
                      {flow(row)}
                    </Link>
                  ) : (
                    flow(row)
                  )}
                </TableCell>
                <TableCell>{row.performedBy?.name ?? "—"}</TableCell>
                <TableCell className="max-w-56 truncate text-muted-foreground" title={row.note}>
                  {row.orderId ? (
                    <Link href={`/orders/${row.orderId}`} className="text-primary hover:underline">
                      View order
                    </Link>
                  ) : (
                    row.note || "—"
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBodyState>
        </TableBody>
      </Table>
      <Pagination
        meta={movements.data?.meta}
        onPageChange={setPage}
        onPageSizeChange={update(setLimit)}
      />
    </>
  );
}
