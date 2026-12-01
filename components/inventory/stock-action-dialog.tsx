"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Field, NativeSelect } from "@/components/common/fields";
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
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiSend } from "@/lib/api/client";
import { useAction, useAllReps, useRepStock, useWarehouse } from "@/lib/api/queries";
import { formatNumber } from "@/lib/format";

export type StockAction = "restock" | "issue" | "return" | "adjust";

const COPY: Record<StockAction, { title: string; description: string; submit: string }> = {
  restock: {
    title: "Restock warehouse",
    description: "Record stock received into the warehouse (from baking or a supplier).",
    submit: "Add to warehouse",
  },
  issue: {
    title: "Issue stock to a rep",
    description:
      "Move stock from the warehouse to a rep's van. The rep is notified in RichBake Go.",
    submit: "Issue stock",
  },
  return: {
    title: "Return stock to warehouse",
    description: "Move unsold stock from a rep back into the warehouse.",
    submit: "Return stock",
  },
  adjust: {
    title: "Adjust stock",
    description:
      "Correct a count after a stock-take, damage or loss. Use a negative number to remove units. A reason is required.",
    submit: "Save adjustment",
  },
};

type Line = { key: number; productId: string; quantity: string };

export function StockActionDialog({
  action,
  onClose,
  presetRepId,
}: {
  action: StockAction | null;
  onClose: () => void;
  presetRepId?: string;
}) {
  const [repId, setRepId] = useState(presetRepId ?? "");
  const [lines, setLines] = useState<Line[]>([{ key: 1, productId: "", quantity: "" }]);
  const [note, setNote] = useState("");
  // One id per opened dialog: if a submission is sent twice (slow network, double click), the
  // server applies it only once.
  const [clientId] = useState(() => crypto.randomUUID());
  const [submitted, setSubmitted] = useState(false);
  const [shortfall, setShortfall] = useState<
    { name: string; requested: number; available: number }[]
  >([]);
  const [openedFor, setOpenedFor] = useState<StockAction | null>(null);

  if (action !== openedFor) {
    setOpenedFor(action);
    setRepId(presetRepId ?? "");
    setLines([{ key: 0, productId: "", quantity: "" }]);
    setNote("");
    setSubmitted(false);
    setShortfall([]);
  }

  const warehouse = useWarehouse();
  const reps = useAllReps();
  const repStock = useRepStock(repId);
  const needsRep = action === "issue" || action === "return";
  const usesRepStock = action === "return" || (action === "adjust" && Boolean(repId));

  const options = useMemo(() => {
    if (usesRepStock)
      return (repStock.data?.items ?? []).map((item) => ({
        id: item.productId,
        name: item.name,
        available: item.quantity,
      }));
    // Restock and issue need products that are on sale; adjustments may correct any product.
    return (warehouse.data ?? [])
      .filter((row) => action === "adjust" || row.isActive)
      .map((row) => ({ id: row.productId, name: row.name, available: row.warehouseStock }));
  }, [usesRepStock, repStock.data, warehouse.data, action]);
  const availability = new Map(options.map((option) => [option.id, option.available]));
  const activeReps = (reps.data ?? []).filter((rep) => rep.isActive || action !== "issue");

  const parsed = lines.map((line) => ({ ...line, value: Number(line.quantity) }));
  const lineError = (line: (typeof parsed)[number]) => {
    if (!line.productId) return "Choose a product";
    if (!/^-?\d+$/.test(line.quantity.trim()) || line.value === 0)
      return action === "adjust" ? "Enter a whole number other than 0" : "Enter a whole number";
    if (action !== "adjust" && line.value < 0) return "Enter a positive number";
    if (Math.abs(line.value) > 100_000) return "Quantity is too large";
    return "";
  };
  const duplicate = new Set(parsed.map((line) => line.productId)).size !== parsed.length;
  const formErrors = {
    rep: needsRep && !repId ? "Choose a rep" : "",
    note: action === "adjust" && !note.trim() ? "A reason is required" : "",
    lines: parsed.some((line) => lineError(line)) || duplicate,
  };

  const submit = useAction(
    () => {
      const items = parsed.map((line) => ({ productId: line.productId, quantity: line.value }));
      const text = note.trim() || undefined;
      if (action === "restock")
        return apiSend("POST", "/stock/restock", { clientId, items, note: text });
      if (action === "issue")
        return apiSend("POST", "/stock/issue", { clientId, repId, items, note: text });
      if (action === "return")
        return apiSend("POST", "/stock/return", { clientId, repId, items, note: text });
      return apiSend("POST", "/stock/adjust", {
        clientId,
        items: items.map((item) => ({ ...item, ...(repId ? { repId } : {}) })),
        reason: note.trim(),
      });
    },
    {
      invalidate: ["stock", "products", "reps", "dashboard"],
      success: "Stock updated",
      onSuccess: onClose,
    }
  );

  if (!action) return null;
  const copy = COPY[action];

  return (
    <Dialog open onOpenChange={(open) => !open && !submit.isPending && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        <form
          id="stock-form"
          className="grid gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            setShortfall([]);
            if (formErrors.rep || formErrors.note || formErrors.lines) return;
            submit.mutate(undefined, {
              onError: (error) => {
                if (error instanceof ApiError && Array.isArray(error.details))
                  setShortfall(error.details as typeof shortfall);
              },
            });
          }}
        >
          {action !== "restock" ? (
            <Field
              label={action === "adjust" ? "Where (leave empty for the warehouse)" : "Sales rep"}
              error={submitted ? formErrors.rep || undefined : undefined}
            >
              {(props) => (
                <NativeSelect
                  {...props}
                  value={repId}
                  onChange={(event) => (
                    setRepId(event.target.value),
                    setLines([{ key: Date.now(), productId: "", quantity: "" }])
                  )}
                  disabled={Boolean(presetRepId)}
                >
                  <option value="">{action === "adjust" ? "Warehouse" : "Choose a rep"}</option>
                  {activeReps.map((rep) => (
                    <option key={rep.id} value={rep.id}>
                      {rep.name} ({rep.repCode}){rep.isActive ? "" : " · inactive"}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          ) : null}

          <div className="grid gap-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Products
            </p>
            {parsed.map((line, index) => {
              const error = submitted ? lineError(line) : "";
              const available = availability.get(line.productId);
              return (
                <div key={line.key} className="grid grid-cols-[1fr_8rem_auto] items-start gap-2">
                  <div>
                    <NativeSelect
                      value={line.productId}
                      aria-label={`Product ${index + 1}`}
                      onChange={(event) =>
                        setLines((all) =>
                          all.map((item) =>
                            item.key === line.key
                              ? { ...item, productId: event.target.value }
                              : item
                          )
                        )
                      }
                    >
                      <option value="">
                        {usesRepStock && !options.length
                          ? "This rep holds no stock"
                          : "Choose a product"}
                      </option>
                      {options.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name} · {formatNumber(option.available)}{" "}
                          {usesRepStock ? "held" : "in warehouse"}
                        </option>
                      ))}
                    </NativeSelect>
                    {error ? (
                      <p className="mt-1 text-xs text-destructive">{error}</p>
                    ) : available !== undefined && action !== "restock" ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatNumber(available)} available
                      </p>
                    ) : null}
                  </div>
                  <Input
                    inputMode="numeric"
                    aria-label={`Quantity ${index + 1}`}
                    placeholder={action === "adjust" ? "+/- qty" : "Qty"}
                    value={line.quantity}
                    onChange={(event) =>
                      setLines((all) =>
                        all.map((item) =>
                          item.key === line.key ? { ...item, quantity: event.target.value } : item
                        )
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove line"
                    disabled={lines.length === 1}
                    onClick={() => setLines((all) => all.filter((item) => item.key !== line.key))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              );
            })}
            {submitted && duplicate ? (
              <p className="text-xs text-destructive">Each product can appear only once.</p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit"
              disabled={lines.length >= 100}
              onClick={() =>
                setLines((all) => [...all, { key: Date.now(), productId: "", quantity: "" }])
              }
            >
              <Plus /> Add product
            </Button>
          </div>

          <Field
            label={action === "adjust" ? "Reason" : "Note (optional)"}
            error={submitted ? formErrors.note || undefined : undefined}
          >
            {(props) => (
              <Textarea
                {...props}
                rows={2}
                maxLength={500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={
                  action === "adjust" ? "e.g. Stock-take on 28 Nov: 3 loaves damaged" : ""
                }
              />
            )}
          </Field>

          {shortfall.length ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive-soft p-3 text-sm text-destructive"
            >
              <p className="font-semibold">Not enough warehouse stock</p>
              <ul className="mt-1 list-disc pl-5">
                {shortfall.map((row) => (
                  <li key={row.name}>
                    {row.name}: requested {formatNumber(row.requested)}, available{" "}
                    {formatNumber(row.available)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submit.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="stock-form" disabled={submit.isPending}>
            {submit.isPending ? <Loader2 className="animate-spin" /> : null}
            {copy.submit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
