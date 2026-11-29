"use client";

import { Ban, Printer } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Field } from "@/components/common/fields";
import { PageHeader, Panel } from "@/components/common/page-header";
import { ErrorState, Spinner } from "@/components/common/states";
import { OrderStatusPill } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { apiSend, errorMessage } from "@/lib/api/client";
import { useAction, useOrder, useReceipt } from "@/lib/api/queries";
import { formatDateTime, formatNaira, formatNumber, PAYMENT_LABELS } from "@/lib/format";

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const order = useOrder(id);
  const receipt = useReceipt(id);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const reasonValid = reason.trim().length >= 3 && reason.trim().length <= 200;

  const cancel = useAction(
    () => apiSend("POST", `/orders/${id}/cancel`, { reason: reason.trim() }),
    {
      invalidate: ["orders", "dashboard", "reports", "stock", "customers", "reps"],
      success: "Order cancelled. The rep's stock has been restored.",
      onSuccess: () => {
        setCancelling(false);
        setReason("");
      },
    }
  );

  if (order.isPending) return <Spinner />;
  if (order.isError)
    return (
      <Panel>
        <ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} />
      </Panel>
    );
  const data = order.data;
  const units = data.items.reduce((sum, item) => sum + item.qty, 0);
  const business = receipt.data?.business;

  return (
    <>
      <PageHeader
        back={{ href: "/orders", label: "Orders" }}
        title={data.orderNo}
        description={
          <span className="flex flex-wrap items-center gap-2">
            Receipt {data.receiptNo} · {formatDateTime(data.placedAt)}{" "}
            <OrderStatusPill status={data.status} />
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Print receipt
            </Button>
            {data.status === "COMPLETED" ? (
              <Button variant="destructive" onClick={() => setCancelling(true)}>
                <Ban /> Cancel order
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <div className="border-b px-5 py-4 print:block">
            <p className="text-lg font-extrabold">{business?.name ?? "RichBake"}</p>
            {business?.address || business?.phone ? (
              <p className="text-xs text-muted-foreground">
                {[business.address, business.phone].filter(Boolean).join(" · ")}
              </p>
            ) : null}
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead className="text-right">Unit price</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Line total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((item) => (
                <TableRow key={item.productId}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell className="text-right">{formatNaira(item.unitPrice)}</TableCell>
                  <TableCell className="text-right">{formatNumber(item.qty)}</TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatNaira(item.lineTotal)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2} className="font-bold">
                  Total
                </TableCell>
                <TableCell className="text-right font-bold">{formatNumber(units)}</TableCell>
                <TableCell className="text-right text-base font-extrabold">
                  {formatNaira(data.total)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
          {data.note ? (
            <div className="border-t px-5 py-4 text-sm">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Note from rep
              </p>
              <p className="mt-1 whitespace-pre-wrap">{data.note}</p>
            </div>
          ) : null}
        </Panel>

        <div className="grid content-start gap-6">
          <Panel title="Details">
            <dl className="grid gap-3 p-5 text-sm">
              <Row label="Payment">{PAYMENT_LABELS[data.paymentMethod]}</Row>
              <Row label="Sales rep">
                {data.repId ? (
                  <Link
                    href={`/reps/${data.repId.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {data.repId.name} ({data.repId.repCode})
                  </Link>
                ) : (
                  "—"
                )}
              </Row>
              {data.repId?.vehicleReg ? <Row label="Vehicle">{data.repId.vehicleReg}</Row> : null}
              <Row label="Customer">
                {data.customerId ? (
                  <Link
                    href={`/customers/${data.customerId.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {data.customerId.name}
                  </Link>
                ) : (
                  "—"
                )}
              </Row>
              {data.customerId?.phone ? <Row label="Phone">{data.customerId.phone}</Row> : null}
              {data.customerId?.address ? (
                <Row label="Address">{data.customerId.address}</Row>
              ) : null}
            </dl>
          </Panel>
          {data.status === "CANCELLED" ? (
            <Panel title="Cancellation">
              <dl className="grid gap-3 p-5 text-sm">
                <Row label="When">{formatDateTime(data.cancelledAt)}</Row>
                <Row label="Reason">{data.cancelReason}</Row>
              </dl>
            </Panel>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={`Cancel ${data.orderNo}?`}
        description={`The ${formatNumber(units)} units go back into ${data.repId?.name ?? "the rep"}'s stock, the customer's totals are reduced and the rep is notified. This cannot be undone.`}
        confirmLabel="Cancel order"
        destructive
        pending={cancel.isPending}
        confirmDisabled={!reasonValid}
        onConfirm={() => cancel.mutate(undefined)}
      >
        <Field label="Reason" hint="3 to 200 characters. The rep sees this reason.">
          {(props) => (
            <Textarea
              {...props}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={200}
              rows={3}
              placeholder="e.g. Customer returned the goods"
            />
          )}
        </Field>
      </ConfirmDialog>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
