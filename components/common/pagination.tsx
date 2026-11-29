"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import type { ListMeta } from "@/lib/api/client";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGE_SIZES = [10, 20, 50, 100];

export function Pagination({
  meta,
  onPageChange,
  onPageSizeChange,
}: {
  meta?: ListMeta;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}) {
  if (!meta || meta.total === 0) return null;
  const { page, totalPages, limit, total } = meta;
  const first = (page - 1) * limit + 1;
  const last = Math.min(total, page * limit);

  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => start + index);
  const button =
    "inline-flex h-8 min-w-8 items-center justify-center rounded-lg border bg-card px-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 sm:flex-row"
    >
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>
          {formatNumber(first)}–{formatNumber(last)} of {formatNumber(total)}
        </span>
        {onPageSizeChange ? (
          <label className="flex items-center gap-1.5">
            <span className="sr-only sm:not-sr-only">· Rows</span>
            <select
              value={limit}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
              className="h-8 rounded-lg border bg-card px-2 text-sm font-medium text-foreground"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={button}
          onClick={() => onPageChange(1)}
          disabled={page <= 1}
          aria-label="First page"
        >
          <ChevronsLeft className="size-4" />
        </button>
        <button
          type="button"
          className={button}
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" />
        </button>
        {pages.map((number) => (
          <button
            key={number}
            type="button"
            onClick={() => onPageChange(number)}
            aria-current={number === page ? "page" : undefined}
            className={cn(
              button,
              number === page &&
                "border-primary bg-primary text-primary-foreground hover:bg-primary"
            )}
          >
            {number}
          </button>
        ))}
        <button
          type="button"
          className={button}
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </button>
        <button
          type="button"
          className={button}
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages}
          aria-label="Last page"
        >
          <ChevronsRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}
