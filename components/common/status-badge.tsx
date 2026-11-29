import { cn } from "@/lib/utils";
import type { Tone } from "./stat-card";

const TONE_CLASSES: Record<Tone, string> = {
  brand: "bg-secondary text-primary-dark border-primary/20",
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/20",
  danger: "bg-destructive-soft text-destructive border-destructive/20",
  muted: "bg-muted text-muted-foreground border-border",
};

export function Pill({
  tone = "muted",
  children,
  className,
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {children}
    </span>
  );
}

export const OrderStatusPill = ({ status }: { status: "COMPLETED" | "CANCELLED" }) =>
  status === "COMPLETED" ? (
    <Pill tone="success">Completed</Pill>
  ) : (
    <Pill tone="danger">Cancelled</Pill>
  );

export const ActivePill = ({ active }: { active: boolean }) =>
  active ? <Pill tone="success">Active</Pill> : <Pill tone="muted">Inactive</Pill>;

export const ReceiptBookPill = ({ status }: { status: "ACTIVE" | "FULL" | "VOIDED" }) =>
  status === "ACTIVE" ? (
    <Pill tone="success">Active</Pill>
  ) : status === "FULL" ? (
    <Pill tone="brand">Full</Pill>
  ) : (
    <Pill tone="danger">Voided</Pill>
  );
