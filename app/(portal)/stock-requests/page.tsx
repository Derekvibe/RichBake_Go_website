"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Field } from "@/components/common/fields";
import { PageHeader, Panel } from "@/components/common/page-header";
import { Pagination } from "@/components/common/pagination";
import { TableBodyState } from "@/components/common/states";
import { Pill } from "@/components/common/status-badge";
import type { Tone } from "@/components/common/stat-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiSend } from "@/lib/api/client";
import { useAction, useStockOverview, useStockRequests } from "@/lib/api/queries";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { StockRequest } from "@/lib/types";

const STATUS: Record<StockRequest["status"], { label: string; tone: Tone }> = {
  PENDING: { label: "Waiting", tone: "warning" },
  FULFILLED: { label: "Stock given", tone: "success" },
  DECLINED: { label: "Declined", tone: "danger" },
  WITHDRAWN: { label: "Withdrawn by rep", tone: "muted" },
};

/** Stock that sales reps have asked for. Giving stock moves it from the warehouse straight away. */
export default function StockRequestsPage() {
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [page, setPage] = useState(1);
  const requests = useStockRequests({
    page,
    limit: 20,
    status: filter === "pending" ? "pending" : undefined,
  });
  const overview = useStockOverview();
  const [giving, setGiving] = useState<StockRequest | null>(null);
  const [declining, setDeclining] = useState<StockRequest | null>(null);

  const warehouse = (productId: string) =>
    overview.data?.items.find((item) => item.productId === productId)?.warehouse;
  const list = requests.data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Stock requests"
        description="Stock that sales reps have asked for. You are notified of every new request. Giving stock moves it from the warehouse to the rep straight away."
      />
      <Tabs
        value={filter}
        onValueChange={(value) => {
          setFilter(value as "pending" | "all");
          setPage(1);
        }}
        className="mb-4"
      >
        <TabsList>
          <TabsTrigger value="pending">Waiting</TabsTrigger>
          <TabsTrigger value="all">All requests</TabsTrigger>
        </TabsList>
      </Tabs>
      <Panel>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sales rep</TableHead>
              <TableHead>Asked for</TableHead>
              <TableHead>Note</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableBodyState
              columns={5}
              isLoading={requests.isPending}
              error={requests.error}
              onRetry={() => requests.refetch()}
              isEmpty={!list.length}
              empty={{
                title: filter === "pending" ? "No requests waiting" : "No requests yet",
                message: "When a sales rep asks for stock in the app, it appears here.",
              }}
            >
              {list.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="align-top">
                    {request.rep ? (
                      <Link
                        href={`/reps/${request.rep.id}`}
                        className="font-medium hover:text-primary"
                      >
                        {request.rep.name}
                      </Link>
                    ) : (
                      "Sales rep"
                    )}
                    <span className="block text-xs text-muted-foreground">
                      {request.rep?.repCode ? `${request.rep.repCode} · ` : ""}
                      {formatDateTime(request.createdAt)}
                    </span>
                  </TableCell>
                  <TableCell className="align-top">
                    <ul className="grid gap-0.5">
                      {request.items.map((item) => (
                        <li key={item.productId}>
                          <span className="font-semibold">{formatNumber(item.quantity)}</span> ×{" "}
                          {item.name}
                          {item.issuedQuantity !== undefined &&
                          item.issuedQuantity !== item.quantity ? (
                            <span className="text-muted-foreground">
                              {" "}
                              (gave {formatNumber(item.issuedQuantity)})
                            </span>
                          ) : null}
                          {request.status === "PENDING" &&
                          warehouse(item.productId) !== undefined ? (
                            <span className="text-xs text-muted-foreground">
                              {" "}
                              · warehouse has {formatNumber(warehouse(item.productId))}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </TableCell>
                  <TableCell className="max-w-64 align-top text-sm whitespace-normal text-muted-foreground">
                    {request.note || "—"}
                    {request.responseNote && request.status !== "PENDING" ? (
                      <span className="mt-1 block">Your reply: {request.responseNote}</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="align-top">
                    <Pill tone={STATUS[request.status].tone}>{STATUS[request.status].label}</Pill>
                    {request.handledBy && request.handledAt ? (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {formatDateTime(request.handledAt)}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right align-top">
                    {request.status === "PENDING" ? (
                      <div className="flex justify-end gap-2">
                        <Button size="sm" onClick={() => setGiving(request)}>
                          <Check /> Give stock
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setDeclining(request)}>
                          <X /> Decline
                        </Button>
                      </div>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBodyState>
          </TableBody>
        </Table>
        <Pagination meta={requests.data?.meta} onPageChange={setPage} />
      </Panel>

      {giving ? (
        <GiveStockDialog request={giving} warehouse={warehouse} onClose={() => setGiving(null)} />
      ) : null}
      {declining ? <DeclineDialog request={declining} onClose={() => setDeclining(null)} /> : null}
    </>
  );
}

function GiveStockDialog({
  request,
  warehouse,
  onClose,
}: {
  request: StockRequest;
  warehouse: (productId: string) => number | undefined;
  onClose: () => void;
}) {
  const [quantities, setQuantities] = useState<Record<string, string>>(
    Object.fromEntries(request.items.map((item) => [item.productId, String(item.quantity)]))
  );
  const [note, setNote] = useState("");
  const items = request.items
    .map((item) => ({ productId: item.productId, quantity: Number(quantities[item.productId]) }))
    .filter((item) => item.quantity > 0);
  const invalid = Object.values(quantities).some((value) => !/^\d+$/.test(value.trim()));

  const give = useAction(
    () =>
      apiSend("POST", `/stock-requests/${request.id}/fulfil`, {
        items,
        note: note.trim() || undefined,
      }),
    {
      invalidate: ["stockRequests", "stock", "reps", "dashboard"],
      success: "Stock given to the rep",
      onSuccess: onClose,
    }
  );

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Give stock to ${request.rep?.name ?? "the rep"}`}
      description="Change a quantity if you can't give the full amount (0 leaves a product out). The stock moves from the warehouse straight away and the rep is notified."
      confirmLabel="Give stock"
      pending={give.isPending}
      confirmDisabled={invalid || !items.length}
      onConfirm={() => give.mutate(undefined)}
    >
      <div className="grid gap-3">
        {request.items.map((item) => (
          <Field
            key={item.productId}
            label={item.name}
            hint={`Asked for ${formatNumber(item.quantity)}${warehouse(item.productId) !== undefined ? ` · warehouse has ${formatNumber(warehouse(item.productId))}` : ""}`}
          >
            {(props) => (
              <Input
                {...props}
                placeholder={`e.g. ${item.quantity}`}
                inputMode="numeric"
                value={quantities[item.productId]}
                onChange={(event) =>
                  setQuantities((current) => ({
                    ...current,
                    [item.productId]: event.target.value.replace(/\D/g, ""),
                  }))
                }
              />
            )}
          </Field>
        ))}
        <Field label="Note for the rep (optional)">
          {(props) => (
            <Textarea
              {...props}
              placeholder="e.g. Pick up from the bakery at 7am"
              maxLength={300}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          )}
        </Field>
      </div>
    </ConfirmDialog>
  );
}

function DeclineDialog({ request, onClose }: { request: StockRequest; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const decline = useAction(
    () => apiSend("POST", `/stock-requests/${request.id}/decline`, { reason: reason.trim() }),
    { invalidate: ["stockRequests"], success: "Request declined", onSuccess: onClose }
  );
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Decline this request?"
      description={`${request.rep?.name ?? "The rep"} will be notified and will see your reason.`}
      confirmLabel="Decline request"
      destructive
      pending={decline.isPending}
      confirmDisabled={reason.trim().length < 3}
      onConfirm={() => decline.mutate(undefined)}
    >
      <Field label="Reason" hint="At least 3 characters">
        {(props) => (
          <Textarea
            {...props}
            placeholder="e.g. No baking today, ask again tomorrow"
            maxLength={300}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            autoFocus
          />
        )}
      </Field>
    </ConfirmDialog>
  );
}
