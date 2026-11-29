/** Builds a CSV file in the browser and starts a download. */

type Cell = string | number | boolean | null | undefined;

function escape(value: Cell) {
  const text = value === null || value === undefined ? "" : String(value);
  // Prefix formula-like values so spreadsheet apps do not execute them.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function downloadCsv(filename: string, headers: string[], rows: Cell[][]) {
  const content = [headers, ...rows].map((row) => row.map(escape).join(",")).join("\r\n");
  const blob = new Blob([`﻿${content}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Naira value for spreadsheets (plain number, two decimals). */
export const csvNaira = (kobo: number | null | undefined) => ((kobo ?? 0) / 100).toFixed(2);
