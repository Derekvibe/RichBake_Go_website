"use client";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Ban,
  Info,
  PackagePlus,
  ShoppingBag,
  SlidersHorizontal,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { PageHeader, Panel } from "@/components/common/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/common/states";
import { useCancelledOrders, useMovements } from "@/lib/api/queries";
import { errorMessage } from "@/lib/api/client";
import { formatDateTime, formatNaira, formatNumber, MOVEMENT_LABELS } from "@/lib/format";
import type { MovementType } from "@/lib/types";

type Event = {
  id: string;
  at: string;
  icon: typeof Ban;
  tone: string;
  title: React.ReactNode;
  detail?: React.ReactNode;
  actor?: string;
};

const MOVEMENT_ICONS: Record<MovementType, { icon: typeof Ban; tone: string }> = {
  RESTOCK: { icon: PackagePlus, tone: "bg-success-soft text-success" },
  ISSUE_TO_REP: { icon: ArrowUpFromLine, tone: "bg-secondary text-primary" },
  SALE: { icon: ShoppingBag, tone: "bg-muted text-muted-foreground" },
  CANCEL_RETURN: { icon: Undo2, tone: "bg-warning-soft text-warning" },
  RETURN_TO_WAREHOUSE: { icon: ArrowDownToLine, tone: "bg-secondary text-primary" },
  ADJUSTMENT: { icon: SlidersHorizontal, tone: "bg-destructive-soft text-destructive" },
};

/**
 * Recent operational events. RichBake records stock movements and cancellations with the person
 * responsible; other changes (accounts, prices) are not logged by the API and are not shown.
 */
export default function ActivityPage() {
  const movements = useMovements({ page: 1, limit: 60 });
  const cancelled = useCancelledOrders({ page: 1, limit: 30 });

  const events = useMemo<Event[]>(() => {
    const fromMovements = (movements.data?.items ?? []).map((row) => ({
      id: `m-${row.id}`,
      at: row.createdAt,
      ...MOVEMENT_ICONS[row.type],
      title: (
        <>
          {MOVEMENT_LABELS[row.type]}: {formatNumber(Math.abs(row.quantity))} ×{" "}
          {row.productId?.name ?? "product"}
          {row.repId ? (
            <>
              {" "}
              ·{" "}
              <Link href={`/reps/${row.repId.id}`} className="text-primary hover:underline">
                {row.repId.name}
              </Link>
            </>
          ) : null}
        </>
      ),
      detail: row.orderId ? (
        <Link href={`/orders/${row.orderId}`} className="text-primary hover:underline">
          View order
        </Link>
      ) : (
        row.note
      ),
      actor: row.performedBy?.name,
    }));
    const fromCancellations = (cancelled.data?.items ?? []).map((order) => ({
      id: `c-${order.id}`,
      at: order.cancelledAt ?? order.placedAt,
      icon: Ban,
      tone: "bg-destructive-soft text-destructive",
      title: (
        <>
          Order{" "}
          <Link href={`/orders/${order.id}`} className="text-primary hover:underline">
            {order.orderNo}
          </Link>{" "}
          cancelled · {formatNaira(order.total)}
        </>
      ),
      detail: order.cancelReason ? `“${order.cancelReason}”` : undefined,
      actor: typeof order.cancelledBy === "object" ? order.cancelledBy?.name : undefined,
    }));
    return [...fromMovements, ...fromCancellations].sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()
    );
  }, [movements.data, cancelled.data]);

  const loading = movements.isPending || cancelled.isPending;
  const error = movements.error ?? cancelled.error;

  return (
    <>
      <PageHeader
        title="Activity"
        description="The latest stock movements and order cancellations across RichBake, newest first."
      />
      <div className="mb-4 flex items-start gap-2 rounded-xl border border-primary/20 bg-secondary px-4 py-3 text-sm text-primary-dark">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          This feed shows what RichBake records with a responsible person: stock movements and
          cancellations. For a filterable full history, use{" "}
          <Link href="/inventory?tab=movements" className="font-semibold underline">
            Inventory → Movements
          </Link>{" "}
          and{" "}
          <Link href="/orders?tab=cancelled" className="font-semibold underline">
            Orders → Cancellations
          </Link>
          .
        </p>
      </div>
      <Panel>
        {loading ? (
          <div className="p-5">
            <Spinner />
          </div>
        ) : error ? (
          <ErrorState
            message={errorMessage(error)}
            onRetry={() => (movements.refetch(), cancelled.refetch())}
          />
        ) : !events.length ? (
          <EmptyState title="No activity yet" />
        ) : (
          <ol className="divide-y">
            {events.map((event) => (
              <li key={event.id} className="flex gap-4 px-5 py-4">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-full ${event.tone}`}
                >
                  <event.icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{event.title}</p>
                  {event.detail ? (
                    <p className="truncate text-sm text-muted-foreground">{event.detail}</p>
                  ) : null}
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDateTime(event.at)}
                    {event.actor ? ` · by ${event.actor}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </>
  );
}
