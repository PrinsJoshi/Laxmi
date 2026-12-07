"use client";

import { useSyncExternalStore } from "react";
import { openStatus } from "@/lib/hours";
import { nowIST } from "@/lib/time";
import type { DayHours, Holiday } from "@/lib/types";
import { cn } from "@/lib/utils";

/** minute-resolution clock; 0 on the server so server and client first paint agree */
function subscribe(cb: () => void) {
  const id = setInterval(cb, 30_000);
  return () => clearInterval(id);
}
const snapshot = () => Math.floor(Date.now() / 60_000);

export function OpenStatusPill({ hours, holidays, className, tone = "surface" }: { hours: DayHours[]; holidays: Holiday[]; className?: string; tone?: "surface" | "image" }) {
  const minute = useSyncExternalStore(subscribe, snapshot, () => 0);
  const status = minute ? openStatus(hours, holidays, nowIST(new Date(minute * 60_000))) : null;
  return (
    <span
      className={cn(
        "inline-flex min-h-8 items-center gap-2 rounded-full border px-3.5 py-1 text-[0.8rem] font-medium",
        tone === "image" ? "glass-dark text-on-image" : "border-[var(--glass-border)] bg-card text-foreground shadow-[inset_0_1px_0_var(--glass-border)] backdrop-blur-md",
        className
      )}
      role="status"
    >
      <span
        aria-hidden
        className={cn("size-2 rounded-full", !status ? "bg-muted-foreground/50" : status.open ? "bg-success animate-pulse" : "bg-tint")}
        style={tone === "image" && status?.open ? { background: "#6fcb92" } : undefined}
      />
      {status ? (
        <>
          <span>{status.label}</span>
          {status.detail && <span className={tone === "image" ? "text-on-image-muted" : "text-muted-foreground"}>· {status.detail}</span>}
        </>
      ) : (
        <span>Open daily · closed Tuesdays</span>
      )}
    </span>
  );
}
