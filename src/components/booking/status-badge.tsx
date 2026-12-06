import { BadgeCheckIcon, CircleCheckIcon, ClockIcon, CircleXIcon } from "lucide-react";
import type { BookingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const META: Record<BookingStatus, { label: string; cls: string; Icon: typeof ClockIcon }> = {
  Pending: { label: "Awaiting confirmation", cls: "bg-warning/15 text-warning", Icon: ClockIcon },
  Confirmed: { label: "Confirmed", cls: "bg-success/15 text-success", Icon: CircleCheckIcon },
  Completed: { label: "Completed", cls: "bg-info/15 text-info", Icon: BadgeCheckIcon },
  Cancelled: { label: "Cancelled", cls: "bg-destructive/12 text-destructive", Icon: CircleXIcon },
  Rejected: { label: "Cancelled", cls: "bg-destructive/12 text-destructive", Icon: CircleXIcon },
};

/** Status chip - always icon + text, never colour alone. `short` uses the plain status word (admin lists). */
export function StatusBadge({ status, short, className }: { status: BookingStatus; short?: boolean; className?: string }) {
  const m = META[status];
  return (
    <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap", m.cls, className)}>
      <m.Icon className="size-3.5" aria-hidden />
      {short ? (status === "Rejected" ? "Rejected" : status) : m.label}
    </span>
  );
}
