/** Display helpers. RichBake stores money in kobo and reports business days in Africa/Lagos. */

export const LAGOS_TZ = "Africa/Lagos";

const nairaFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const numberFormatter = new Intl.NumberFormat("en-NG");
const dateFormatter = new Intl.DateTimeFormat("en-NG", {
  timeZone: LAGOS_TZ,
  day: "numeric",
  month: "short",
  year: "numeric",
});
const dateTimeFormatter = new Intl.DateTimeFormat("en-NG", {
  timeZone: LAGOS_TZ,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatNaira(kobo: number | null | undefined) {
  return nairaFormatter.format((kobo ?? 0) / 100);
}

/** Short form for chart axes, e.g. ₦12.5k, ₦1.2m. */
export function formatNairaCompact(kobo: number | null | undefined) {
  const naira = (kobo ?? 0) / 100;
  if (Math.abs(naira) >= 1_000_000) return `₦${(naira / 1_000_000).toFixed(1)}m`;
  if (Math.abs(naira) >= 1_000) return `₦${(naira / 1_000).toFixed(1)}k`;
  return `₦${naira.toFixed(0)}`;
}

/** Parses naira typed by the user into kobo; returns NaN for invalid input. */
export function parseNairaToKobo(value: string) {
  const cleaned = value.replace(/[₦,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return Number.NaN;
  return Math.round(Number(cleaned) * 100);
}

export function koboToNairaInput(kobo: number) {
  return (kobo / 100).toFixed(2).replace(/\.00$/, "");
}

export function formatNumber(value: number | null | undefined) {
  return numberFormatter.format(value ?? 0);
}

export function formatDate(value: string | Date | null | undefined) {
  return value ? dateFormatter.format(new Date(value)) : "—";
}

export function formatDateTime(value: string | Date | null | undefined) {
  return value ? dateTimeFormatter.format(new Date(value)) : "—";
}

export function formatRelative(value: string | Date | null | undefined) {
  if (!value) return "—";
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return formatDate(value);
}

export const PAYMENT_LABELS = { cash: "Cash", transfer: "Transfer", credit: "Credit" } as const;

export const MOVEMENT_LABELS = {
  RESTOCK: "Restock",
  ISSUE_TO_REP: "Issued to rep",
  SALE: "Sale",
  CANCEL_RETURN: "Cancelled sale returned",
  RETURN_TO_WAREHOUSE: "Returned to warehouse",
  ADJUSTMENT: "Adjustment",
} as const;

export function initials(name: string | undefined) {
  if (!name) return "RB";
  const parts = name.trim().split(/\s+/);
  return (
    ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() ||
    "RB"
  );
}
