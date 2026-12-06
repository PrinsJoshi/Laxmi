"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircleIcon, CalendarX2Icon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTime12, toMinutes } from "@/lib/time";
import { cn } from "@/lib/utils";

interface Slot {
  time: string;
  available: boolean;
}
interface AvailabilityResponse {
  ok: boolean;
  open?: boolean;
  message?: string;
  slots?: Slot[];
  code?: string;
}

type Result = { key: string; data?: AvailabilityResponse; error?: string };

interface Props {
  date: string;
  serviceIds: string[];
  value: string;
  onChange: (time: string) => void;
  /** bumping this refetches (used after a "slot was taken" error) */
  refreshToken: number;
  /** called when the chosen time is no longer in the list */
  onStale: () => void;
}

const GROUPS = [
  { label: "Morning", test: (m: number) => m < 12 * 60 },
  { label: "Afternoon", test: (m: number) => m >= 12 * 60 && m < 17 * 60 },
  { label: "Evening", test: (m: number) => m >= 17 * 60 },
];

export function SlotPicker({ date, serviceIds, value, onChange, refreshToken, onStale }: Props) {
  const key = `${date}|${[...serviceIds].sort().join(",")}|${refreshToken}`;
  const [result, setResult] = useState<Result | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!date || serviceIds.length === 0) return;
    const ctrl = new AbortController();
    const url = `/api/availability?date=${encodeURIComponent(date)}&services=${encodeURIComponent(serviceIds.join(","))}`;
    fetch(url, { signal: ctrl.signal, cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as AvailabilityResponse | null;
        if (!res.ok || !data) {
          setResult({ key, error: data?.message ?? "Could not load available times." });
          return;
        }
        setResult({ key, data });
        const stillThere = data.slots?.some((s) => s.time === value && s.available);
        if (value && !stillThere) onStale();
      })
      .catch((e: unknown) => {
        if ((e as Error)?.name !== "AbortError") setResult({ key, error: "Network problem. Please check your connection and try again." });
      });
    return () => ctrl.abort();
    // `value`/`onStale` intentionally omitted: we only refetch when the inputs of the query change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retry]);

  const current = result?.key === key ? result : null;
  const available = useMemo(() => (current?.data?.slots ?? []).filter((s) => s.available), [current]);

  if (!date) {
    return <p className="text-muted-foreground bg-muted/60 rounded-2xl p-5 text-center text-sm">Choose a date to see available times.</p>;
  }

  if (!current) {
    return (
      <div aria-busy="true" aria-live="polite">
        <p className="sr-only">Loading available times</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-12 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (current.error) {
    return (
      <div role="alert" className="border-destructive/30 bg-destructive/10 flex flex-col items-center gap-3 rounded-2xl border p-6 text-center">
        <AlertCircleIcon className="text-destructive size-6" aria-hidden />
        <p className="text-sm">{current.error}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => { setResult(null); setRetry((n) => n + 1); }}>
          <RefreshCwIcon aria-hidden /> Try again
        </Button>
      </div>
    );
  }

  if (current.data && current.data.open === false) {
    return (
      <div className="bg-muted/60 flex flex-col items-center gap-2 rounded-2xl p-6 text-center">
        <CalendarX2Icon className="text-muted-foreground size-6" aria-hidden />
        <p className="text-sm font-medium">{current.data.message ?? "The salon is closed on this day."}</p>
        <p className="text-muted-foreground text-sm">Please pick another date.</p>
      </div>
    );
  }

  if (available.length === 0) {
    return (
      <div className="bg-muted/60 flex flex-col items-center gap-2 rounded-2xl p-6 text-center">
        <CalendarX2Icon className="text-muted-foreground size-6" aria-hidden />
        <p className="text-sm font-medium">No free slots left for this day.</p>
        <p className="text-muted-foreground text-sm">Try another date - or choose fewer services for a shorter visit.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5" aria-live="polite">
      {GROUPS.map((g) => {
        const slots = available.filter((s) => g.test(toMinutes(s.time)));
        if (!slots.length) return null;
        return (
          <fieldset key={g.label}>
            <legend className="text-muted-foreground mb-2 text-xs font-semibold tracking-wider uppercase">{g.label}</legend>
            <div role="radiogroup" aria-label={`${g.label} times`} className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
              {slots.map((s) => {
                const selected = s.time === value;
                return (
                  <button
                    key={s.time}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onChange(s.time)}
                    className={cn(
                      "min-h-12 rounded-xl border px-2 text-sm font-medium transition-colors",
                      selected ? "bg-primary text-primary-foreground border-primary shadow-soft" : "border-border bg-card hover:border-primary/50 hover:bg-secondary"
                    )}
                  >
                    {formatTime12(s.time)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
      <p className="text-muted-foreground text-xs">{available.length} time{available.length === 1 ? "" : "s"} available</p>
    </div>
  );
}
