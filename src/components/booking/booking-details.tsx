import { CalendarDaysIcon, ClockIcon, ScissorsIcon, UserRoundIcon } from "lucide-react";
import { StatusBadge } from "@/components/booking/status-badge";
import type { PublicBooking } from "@/lib/booking/service";
import { rupees } from "@/lib/format";
import { formatDateLong, formatDuration, formatTime12 } from "@/lib/time";
import type { BookingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STEPS: BookingStatus[] = ["Pending", "Confirmed", "Completed"];

const STATUS_COPY: Record<BookingStatus, string> = {
  Pending: "We have your request and the salon will confirm it shortly. Your time is held for you in the meantime.",
  Confirmed: "Your appointment is confirmed. Please arrive 5 minutes early.",
  Completed: "Thank you for visiting Laxmi Hair Art Salon. We hope to see you again!",
  Cancelled: "This booking was cancelled. You can book a new time whenever you like.",
  Rejected: "This booking was cancelled. You can book a new time whenever you like.",
};

function Timeline({ status }: { status: BookingStatus }) {
  if (status === "Cancelled" || status === "Rejected") return null;
  const at = STEPS.indexOf(status);
  return (
    <ol className="flex items-center gap-2" aria-label="Booking progress">
      {STEPS.map((s, i) => (
        <li key={s} className="flex flex-1 items-center gap-2 last:flex-none" aria-current={i === at ? "step" : undefined}>
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full border text-[0.7rem] font-semibold",
              i <= at ? "bg-primary border-primary text-primary-foreground" : "border-border text-muted-foreground bg-card"
            )}
          >
            {i + 1}
          </span>
          <span className={cn("text-xs font-medium", i <= at ? "text-foreground" : "text-muted-foreground")}>{s === "Pending" ? "Received" : s}</span>
          {i < STEPS.length - 1 && <span className={cn("h-px flex-1", i < at ? "bg-primary" : "bg-border")} aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

/** Customer-facing booking card (success page + tracking). Contains no full phone number. */
export function BookingDetails({ booking, showStatus = true }: { booking: PublicBooking; showStatus?: boolean }) {
  return (
    <div className="card-surface overflow-hidden">
      <div className="bg-secondary/60 border-hairline flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Booking ID</p>
          <p className="font-mono text-lg font-semibold tracking-wide">{booking.bookingId}</p>
        </div>
        {showStatus && <StatusBadge status={booking.status} />}
      </div>

      <div className="space-y-5 p-5">
        {showStatus && (
          <>
            <Timeline status={booking.status} />
            <p className="text-muted-foreground text-sm">{STATUS_COPY[booking.status]}</p>
          </>
        )}

        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="flex gap-3">
            <CalendarDaysIcon className="text-copper mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <dt className="text-muted-foreground text-xs">Date</dt>
              <dd className="font-medium">{formatDateLong(booking.date)}</dd>
            </div>
          </div>
          <div className="flex gap-3">
            <ClockIcon className="text-copper mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <dt className="text-muted-foreground text-xs">Time</dt>
              <dd className="font-medium">
                {formatTime12(booking.time)} - {formatTime12(booking.endTime)}
                <span className="text-muted-foreground font-normal"> ({formatDuration(booking.durationMin)})</span>
              </dd>
            </div>
          </div>
          <div className="flex gap-3">
            <UserRoundIcon className="text-copper mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <dt className="text-muted-foreground text-xs">Booked for</dt>
              <dd className="font-medium">
                {booking.firstName} <span className="text-muted-foreground font-normal">· {booking.phoneMasked}</span>
              </dd>
            </div>
          </div>
          <div className="flex gap-3">
            <ScissorsIcon className="text-copper mt-0.5 size-5 shrink-0" aria-hidden />
            <div>
              <dt className="text-muted-foreground text-xs">Barber</dt>
              <dd className="font-medium">{booking.barberName}</dd>
            </div>
          </div>
        </dl>

        <div className="border-hairline border-t pt-4">
          <ul className="space-y-1.5 text-sm">
            {booking.services.map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span className="bg-copper size-1.5 rounded-full" aria-hidden /> {s}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-end justify-between">
            <p className="text-muted-foreground text-xs">Total to pay at the salon</p>
            <p className="display text-3xl leading-none">{rupees(booking.totalAmount)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
