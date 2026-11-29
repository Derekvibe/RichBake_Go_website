"use client";

import { Loader2, Plus } from "lucide-react";
import { useState } from "react";
import { Field, NativeSelect } from "@/components/common/fields";
import { PageHeader, Panel } from "@/components/common/page-header";
import { ReceiptBooksTable } from "@/components/receipt-books/books-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiSend } from "@/lib/api/client";
import { useAction, useAllReps } from "@/lib/api/queries";

export default function ReceiptBooksPage() {
  const [assigning, setAssigning] = useState(false);
  return (
    <>
      <PageHeader
        title="Receipt books"
        description="Paper receipt books assigned to reps. Each number can be used once; you are alerted when 10 numbers remain."
        actions={
          <Button onClick={() => setAssigning(true)}>
            <Plus /> Assign book
          </Button>
        }
      />
      <Panel>
        <ReceiptBooksTable />
      </Panel>
      <AssignBookDialog open={assigning} onOpenChange={setAssigning} />
    </>
  );
}

function AssignBookDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const reps = useAllReps();
  const [repId, setRepId] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const startNo = Number(start);
  const endNo = Number(end);
  const errors = {
    rep: repId ? "" : "Choose a rep",
    start: /^\d+$/.test(start) && startNo > 0 ? "" : "Enter the first number",
    end:
      !/^\d+$/.test(end) || endNo < startNo
        ? "Enter a last number not lower than the first"
        : endNo - startNo + 1 > 1000
          ? "A book cannot exceed 1000 numbers"
          : "",
  };

  const assign = useAction(() => apiSend("POST", "/receipt-books", { repId, startNo, endNo }), {
    invalidate: ["receiptBooks"],
    success: "Receipt book assigned",
    onSuccess: () => {
      onOpenChange(false);
      setRepId("");
      setStart("");
      setEnd("");
      setSubmitted(false);
    },
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !assign.isPending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign a receipt book</DialogTitle>
          <DialogDescription>
            The range must not overlap a book that is already active or full.
          </DialogDescription>
        </DialogHeader>
        <form
          id="book-form"
          className="grid gap-4 sm:grid-cols-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (!Object.values(errors).some(Boolean)) assign.mutate(undefined);
          }}
        >
          <Field
            label="Sales rep"
            error={submitted ? errors.rep || undefined : undefined}
            className="sm:col-span-2"
          >
            {(props) => (
              <NativeSelect
                {...props}
                value={repId}
                onChange={(event) => setRepId(event.target.value)}
              >
                <option value="">Choose a rep</option>
                {(reps.data ?? [])
                  .filter((rep) => rep.isActive)
                  .map((rep) => (
                    <option key={rep.id} value={rep.id}>
                      {rep.name} ({rep.repCode})
                    </option>
                  ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="First number" error={submitted ? errors.start || undefined : undefined}>
            {(props) => (
              <Input
                {...props}
                inputMode="numeric"
                value={start}
                onChange={(event) => setStart(event.target.value)}
                placeholder="1001"
              />
            )}
          </Field>
          <Field
            label="Last number"
            error={submitted ? errors.end || undefined : undefined}
            hint={!errors.start && !errors.end ? `${endNo - startNo + 1} numbers` : undefined}
          >
            {(props) => (
              <Input
                {...props}
                inputMode="numeric"
                value={end}
                onChange={(event) => setEnd(event.target.value)}
                placeholder="1100"
              />
            )}
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={assign.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="book-form" disabled={assign.isPending}>
            {assign.isPending ? <Loader2 className="animate-spin" /> : null}
            Assign book
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
