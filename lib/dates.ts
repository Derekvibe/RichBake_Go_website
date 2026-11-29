import { LAGOS_TZ } from "./format";

/**
 * Lagos is UTC+1 all year (no daylight saving). Report endpoints take `YYYY-MM-DD` Lagos days;
 * list endpoints (`/orders`, `/stock/movements`) take ISO instants, so day pickers are converted
 * to the first and last millisecond of the Lagos day.
 */

export function lagosToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: LAGOS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function lagosDayStartIso(day: string) {
  return new Date(`${day}T00:00:00.000+01:00`).toISOString();
}

export function lagosDayEndIso(day: string) {
  return new Date(`${day}T23:59:59.999+01:00`).toISOString();
}

/** `{ from, to }` ISO query values for a picked Lagos day range; empty values are omitted. */
export function isoRange(from?: string, to?: string) {
  return {
    from: from ? lagosDayStartIso(from) : undefined,
    to: to ? lagosDayEndIso(to) : undefined,
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Readable label for a report series key (`2026-11-27`, `2026-11-27T14:00`, `2026-11`). */
export function seriesLabel(key: string, groupBy: string) {
  if (groupBy === "hour") return `${key.slice(11, 13)}:00`;
  if (groupBy === "month")
    return `${MONTHS[Number(key.slice(5, 7)) - 1] ?? key} ${key.slice(2, 4)}`;
  const date = new Date(`${key.slice(0, 10)}T12:00:00+01:00`);
  return date.toLocaleDateString("en-NG", { timeZone: LAGOS_TZ, day: "numeric", month: "short" });
}
