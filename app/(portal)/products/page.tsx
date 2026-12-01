"use client";

import { ImageIcon, Loader2, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import {
  Field,
  FilterBar,
  NativeSelect,
  SearchInput,
  useDebouncedValue,
} from "@/components/common/fields";
import { PageHeader, Panel } from "@/components/common/page-header";
import { Pagination } from "@/components/common/pagination";
import { TableBodyState } from "@/components/common/states";
import { ActivePill, Pill } from "@/components/common/status-badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiSend } from "@/lib/api/client";
import { useAction, useProducts } from "@/lib/api/queries";
import { formatNaira, formatNumber, koboToNairaInput, parseNairaToKobo } from "@/lib/format";
import type { Product } from "@/lib/types";

export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [toggling, setToggling] = useState<Product | null>(null);
  const q = useDebouncedValue(search.trim());
  // Without `status=all` the API returns only products that are on sale.
  const products = useProducts({
    q: q || undefined,
    status: status === "all" ? "all" : undefined,
    page,
    limit: 20,
  });
  const items = products.data?.items ?? [];

  const toggle = useAction(
    (product: Product) =>
      apiSend("PATCH", `/products/${product.id}/status`, { isActive: !product.isActive }),
    {
      invalidate: ["products", "stock", "dashboard"],
      success: (_result, product) =>
        product.isActive ? `${product.name} is no longer sold` : `${product.name} is back on sale`,
      onSuccess: () => setToggling(null),
    }
  );

  return (
    <>
      <PageHeader
        title="Products"
        description="The RichBake catalogue reps sell from. Prices apply to new orders; past orders keep the price they were sold at."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus /> Add product
          </Button>
        }
      />
      <Panel>
        <FilterBar>
          <SearchInput
            value={search}
            onChange={(value) => (setSearch(value), setPage(1))}
            placeholder="Search products"
          />
          <NativeSelect
            value={status}
            onChange={(event) => (setStatus(event.target.value), setPage(1))}
            aria-label="Status"
            className="sm:w-40"
          >
            <option value="all">All products</option>
            <option value="active">On sale only</option>
          </NativeSelect>
        </FilterBar>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Unit price</TableHead>
              <TableHead className="text-right">Warehouse stock</TableHead>
              <TableHead className="text-right">Low-stock alert at</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-44" />
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableBodyState
              columns={6}
              isLoading={products.isPending}
              error={products.error}
              onRetry={() => products.refetch()}
              isEmpty={!items.length}
              empty={{
                title: "No products",
                message: q ? "Try a different search." : "Add the first product reps can sell.",
              }}
            >
              {items.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {product.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary already serves resized images
                        <img
                          src={product.imageUrl}
                          alt=""
                          className="size-10 rounded-lg border object-cover"
                        />
                      ) : (
                        <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <ImageIcon className="size-4" aria-hidden />
                        </span>
                      )}
                      <span className="font-semibold">{product.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatNaira(product.unitPrice)}
                  </TableCell>
                  <TableCell className="text-right">
                    {product.warehouseStock <= product.lowStockThreshold ? (
                      <Pill tone="danger">{formatNumber(product.warehouseStock)}</Pill>
                    ) : (
                      formatNumber(product.warehouseStock)
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatNumber(product.lowStockThreshold)}
                  </TableCell>
                  <TableCell>
                    <ActivePill active={product.isActive} />
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(product)}>
                      <Pencil /> Edit
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setToggling(product)}>
                      {product.isActive ? "Stop selling" : "Sell again"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBodyState>
          </TableBody>
        </Table>
        <Pagination meta={products.data?.meta} onPageChange={setPage} />
      </Panel>

      <ProductDialog product={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={Boolean(toggling)}
        onOpenChange={(open) => !open && setToggling(null)}
        title={
          toggling?.isActive ? `Stop selling ${toggling?.name}?` : `Sell ${toggling?.name} again?`
        }
        description={
          toggling?.isActive
            ? "Reps can no longer add it to new orders and it is hidden from their catalogue. Stock and sales history are kept."
            : "Reps can sell it again from their current stock."
        }
        confirmLabel={toggling?.isActive ? "Stop selling" : "Sell again"}
        destructive={toggling?.isActive}
        pending={toggle.isPending}
        onConfirm={() => toggling && toggle.mutate(toggling)}
      />
    </>
  );
}

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function ProductDialog({
  product,
  onClose,
}: {
  product: Product | "new" | null;
  onClose: () => void;
}) {
  const editing = product && product !== "new" ? product : null;
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [threshold, setThreshold] = useState("10");
  const [picture, setPicture] = useState<File | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const key = product ? (editing?.id ?? "new") : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    setSubmitted(false);
    setPicture(null);
    setName(editing?.name ?? "");
    setPrice(editing ? koboToNairaInput(editing.unitPrice) : "");
    setThreshold(String(editing?.lowStockThreshold ?? 10));
  }

  const kobo = parseNairaToKobo(price);
  const thresholdNumber = Number(threshold);
  const errors = {
    name:
      name.trim().length < 2
        ? "Enter the product name"
        : name.trim().length > 100
          ? "Name is too long"
          : "",
    price:
      !Number.isFinite(kobo) || kobo <= 0
        ? "Enter a price greater than ₦0"
        : kobo > 100_000_000
          ? "Price is too high"
          : "",
    threshold: !/^\d+$/.test(threshold) || thresholdNumber > 100_000 ? "Enter a whole number" : "",
    picture:
      picture && !ALLOWED_TYPES.includes(picture.type)
        ? "Use a JPEG, PNG or WebP image"
        : picture && picture.size > 2 * 1024 * 1024
          ? "Image must be 2 MB or smaller"
          : "",
  };

  const save = useAction(
    () => {
      const form = new FormData();
      form.set("name", name.trim());
      form.set("unitPrice", String(kobo));
      form.set("lowStockThreshold", String(thresholdNumber));
      if (picture) form.set("picture", picture);
      return editing
        ? apiSend<Product>("PATCH", `/products/${editing.id}`, form)
        : apiSend<Product>("POST", "/products", form);
    },
    {
      invalidate: ["products", "stock", "dashboard"],
      success: editing ? "Product saved" : "Product added",
      onSuccess: onClose,
    }
  );

  const show = (field: keyof typeof errors) =>
    submitted || field === "picture" ? errors[field] || undefined : undefined;

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${editing.name}` : "Add a product"}</DialogTitle>
          <DialogDescription>
            Warehouse stock is changed from Inventory so every change is recorded.
          </DialogDescription>
        </DialogHeader>
        <form
          id="product-form"
          className="grid gap-4 sm:grid-cols-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (!Object.values(errors).some(Boolean)) save.mutate(undefined);
          }}
        >
          <Field label="Name" error={show("name")} className="sm:col-span-2">
            {(props) => (
              <Input
                {...props}
                placeholder="e.g. Sweet Bread"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                autoFocus
              />
            )}
          </Field>
          <Field label="Unit price (₦)" error={show("price")}>
            {(props) => (
              <Input
                {...props}
                inputMode="decimal"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                placeholder="e.g. 1500"
              />
            )}
          </Field>
          <Field label="Low-stock alert at" error={show("threshold")} hint="Units">
            {(props) => (
              <Input
                {...props}
                placeholder="e.g. 10"
                inputMode="numeric"
                value={threshold}
                onChange={(event) => setThreshold(event.target.value)}
              />
            )}
          </Field>
          <Field
            label="Picture"
            error={show("picture")}
            hint={
              editing?.imageUrl
                ? "Leave empty to keep the current picture"
                : "Optional · JPEG, PNG or WebP up to 2 MB"
            }
            className="sm:col-span-2"
          >
            {(props) => (
              <Input
                {...props}
                type="file"
                accept={ALLOWED_TYPES.join(",")}
                onChange={(event) => setPicture(event.target.files?.[0] ?? null)}
              />
            )}
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="product-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="animate-spin" /> : null}
            {editing ? "Save product" : "Add product"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
