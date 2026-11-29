"use client";

import { DateRange, NativeSelect } from "@/components/common/fields";
import { lagosToday } from "@/lib/dates";
import type { GroupBy, Period } from "@/lib/types";

export type PeriodValue = { period: Period; from: string; to: string };

export const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "year", label: "This year" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom range" },
];

/** Query parameters understood by every `/reports/*` endpoint. */
export function periodParams(value: PeriodValue, groupBy?: GroupBy | "") {
  const custom = value.period === "custom" && value.from && value.to;
  return {
    period: value.period === "custom" && !custom ? "month" : value.period,
    from: custom ? value.from : undefined,
    to: custom ? value.to : undefined,
    groupBy: groupBy || undefined,
  };
}

export function periodLabel(value: PeriodValue) {
  if (value.period === "custom" && value.from && value.to) return `${value.from} to ${value.to}`;
  return PERIOD_OPTIONS.find((option) => option.value === value.period)?.label ?? "";
}

export function PeriodPicker({
  value,
  onChange,
}: {
  value: PeriodValue;
  onChange: (value: PeriodValue) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <NativeSelect
        value={value.period}
        onChange={(event) => {
          const period = event.target.value as Period;
          const today = lagosToday();
          onChange(
            period === "custom"
              ? { period, from: value.from || `${today.slice(0, 8)}01`, to: value.to || today }
              : { ...value, period }
          );
        }}
        aria-label="Period"
        className="w-40"
      >
        {PERIOD_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
      {value.period === "custom" ? (
        <DateRange
          from={value.from}
          to={value.to}
          onChange={(range) => onChange({ ...value, ...range })}
        />
      ) : null}
    </div>
  );
}
