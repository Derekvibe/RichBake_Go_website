"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Field, FilterBar, NativeSelect } from "@/components/common/fields";
import { Pagination } from "@/components/common/pagination";
import { TableBodyState } from "@/components/common/states";
import { ReceiptBookPill } from "@/components/common/status-badge";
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
import { apiSend } from "@/lib/api/client";
import { useAction, useAllReps, useReceiptBooks } from "@/lib/api/queries";
import { formatDate, formatNumber } from "@/lib/format";
import type { ReceiptBook } from "@/lib/types";

export function ReceiptBooksTable({ repId }: { repId?: string }) {
  const [status, setStatus] = useState("");
  const [rep, setRep] = useState("");
  const [page, setPage] = useState(1);
  const [voiding, setVoiding] = useState<ReceiptBook | null>(null);
  const [reason, setReason] = useState("");
  const reps = useAllReps();
  const books = useReceiptBooks({
    repId: repId ?? (rep || undefined),
    status: status || undefined,
    page,
    limit: 20,
  });
  const showRep = !repId;

  const voidBook = useAction(
    (book: ReceiptBook) =>
      apiSend(
        "PATCH",
        `/receipt-books/${book.id}/void`,
        reason.trim() ? { reason: reason.trim() } : {}
      ),
    {
      invalidate: ["receiptBooks"],
      success: "Receipt book voided",
      onSuccess: () => {
        setVoiding(null);
        setReason("");
      },
    }
  );

  return (
    <>
      <FilterBar>
        <NativeSelect
          value={status}
          onChange={(event) => (setStatus(event.target.value), setPage(1))}
          aria-label="Status"
          className="sm:w-40"
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="FULL">Full</option>
          <option value="VOIDED">Voided</option>
        </NativeSelect>
        {showRep ? (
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
        ) : null}
      </FilterBar>
      <Table>
        <TableHeader>
          <TableRow>
            {showRep ? <TableHead>Rep</TableHead> : null}
            <TableHead>Range</TableHead>
            <TableHead>Usage</TableHead>
            <TableHead className="text-right">Remaining</TableHead>
            <TableHead>Assigned</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-24" />
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableBodyState
            columns={showRep ? 7 : 6}
            isLoading={books.isPending}
            error={books.error}
            onRetry={() => books.refetch()}
            isEmpty={!books.data?.items.length}
            empty={{
              title: "No receipt books",
              message: "Assign a paper receipt book to a rep to track its numbers.",
            }}
          >
            {books.data?.items.map((book) => {
              const size = book.endNo - book.startNo + 1;
              const used = Math.round((book.usedCount / size) * 100);
              return (
                <TableRow key={book.id}>
                  {showRep ? (
                    <TableCell>
                      {book.repId ? (
                        <Link
                          href={`/reps/${book.repId.id}`}
                          className="font-medium hover:text-primary"
                        >
                          {book.repId.name}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  ) : null}
                  <TableCell className="font-mono text-sm whitespace-nowrap">
                    {book.prefix}
                    {book.startNo} – {book.prefix}
                    {book.endNo}
                  </TableCell>
                  <TableCell className="min-w-36">
                    <div
                      className="h-2 overflow-hidden rounded-full bg-muted"
                      aria-label={`${used}% used`}
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${used}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatNumber(book.usedCount)} of {formatNumber(size)} used
                    </span>
                  </TableCell>
                  <TableCell
                    className={`text-right font-semibold ${book.status === "ACTIVE" && book.remaining <= 10 ? "text-destructive" : ""}`}
                  >
                    {formatNumber(book.remaining)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(book.assignedAt)}</TableCell>
                  <TableCell>
                    <ReceiptBookPill status={book.status} />
                    {book.voidReason ? (
                      <p className="mt-0.5 max-w-40 truncate text-xs text-muted-foreground">
                        {book.voidReason}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right">
                    {book.status === "ACTIVE" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setVoiding(book)}
                      >
                        Void
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBodyState>
        </TableBody>
      </Table>
      <Pagination meta={books.data?.meta} onPageChange={setPage} />

      <ConfirmDialog
        open={Boolean(voiding)}
        onOpenChange={(open) => !open && setVoiding(null)}
        title="Void this receipt book?"
        description={
          voiding
            ? `Numbers ${voiding.startNo}–${voiding.endNo} can no longer be used for new orders. Orders already recorded are not affected. This cannot be undone.`
            : ""
        }
        confirmLabel="Void book"
        destructive
        pending={voidBook.isPending}
        onConfirm={() => voiding && voidBook.mutate(voiding)}
      >
        <Field label="Reason (optional)">
          {(props) => (
            <Input
              {...props}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={200}
              placeholder="e.g. Book lost"
            />
          )}
        </Field>
      </ConfirmDialog>
    </>
  );
}
