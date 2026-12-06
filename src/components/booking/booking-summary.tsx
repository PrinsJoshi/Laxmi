import { CalendarDaysIcon, ClockIcon, ScissorsIcon } from "lucide-react";
import { SALON } from "@/config/salon";
import { priceLabel, rupees } from "@/lib/format";
import { formatDateLong, formatDuration, formatTime12, fromMinutes, toMinutes } from "@/lib/time";
import type { Service } from "@/lib/types";

export interface SummaryProps {
  services: Service[];
  date?: string;
  time?: string;
  className?: string;
}

export function totals(services: Service[]) {
  return {
    total: services.reduce((s, x) => s + x.price, 0),
    duration: services.reduce((s, x) => s + x.durationMin, 0),
    hasStarting: services.some((x) => x.priceFrom),
  };
}

/** Itemised summary used in the sidebar (desktop) and the review step. */
export function BookingSummary({ services, date, time }: SummaryProps) {
  const { total, duration, hasStarting } = totals(services);
  const ends = time ? fromMinutes(toMinutes(time) + duration) : null;
  return (
    <div className="space-y-4 text-sm">
      {services.length === 0 ? (
        <p className="text-muted-foreground">No services selected yet.</p>
      ) : (
        <ul className="divide-hairline divide-y">
          {services.map((s) => (
            <li key={s.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0">
              <span className="flex items-start gap-2">
                <ScissorsIcon className="text-copper mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  <span className="block font-medium">{s.name}</span>
                  <span className="text-muted-foreground text-xs">{formatDuration(s.durationMin)}</span>
                </span>
              </span>
              <span className="shrink-0 font-medium">{priceLabel(s)}</span>
            </li>
          ))}
        </ul>
      )}

      {(date || time) && (
        <div className="bg-muted/60 space-y-1.5 rounded-xl p-3">
          {date && (
            <p className="flex items-center gap-2">
              <CalendarDaysIcon className="text-copper size-4" aria-hidden /> {formatDateLong(date)}
            </p>
          )}
          {time && (
            <p className="flex items-center gap-2">
              <ClockIcon className="text-copper size-4" aria-hidden /> {formatTime12(time)}
              {ends && <span className="text-muted-foreground"> - ends about {formatTime12(ends)}</span>}
            </p>
          )}
        </div>
      )}

      <div className="border-hairline flex items-end justify-between border-t pt-4">
        <div>
          <p className="text-muted-foreground text-xs">Total{hasStarting ? " (starting)" : ""}</p>
          <p className="display text-3xl leading-none">
            {hasStarting ? "from " : ""}
            {rupees(total)}
          </p>
        </div>
        <p className="text-muted-foreground text-right text-xs">
          {services.length > 0 ? `${formatDuration(duration)} total` : ""}
          <span className="block">{SALON.payment.replace("Pay at salon - ", "Pay at salon · ")}</span>
        </p>
      </div>
    </div>
  );
}
