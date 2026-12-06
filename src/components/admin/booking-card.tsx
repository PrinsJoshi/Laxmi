"use client";

import { useMemo, useState, useTransition } from "react";
import { CalendarClockIcon, CheckCheckIcon, CheckIcon, Loader2Icon, PhoneIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { rescheduleBookingAction, setBookingStatusAction, type ActionResult } from "@/app/admin/actions";
import { WhatsAppIcon } from "@/components/icons";
import { DateStrip } from "@/components/booking/date-strip";
import { SlotPicker } from "@/components/booking/slot-picker";
import { StatusBadge } from "@/components/booking/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { publicDays } from "@/lib/booking/public";
import { rupees } from "@/lib/format";
import { formatDateShort, formatTime12, nowIST } from "@/lib/time";
import type { BookingRecord, DayHours, Holiday, NotifyStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/** What the browser needs to know about a booking (no idempotency key). */
export type AdminBooking = Omit<BookingRecord, "idempotencyKey">;

export interface RescheduleConfig {
  hours: DayHours[];
  holidays: Holiday[];
  maxAdvanceDays: number;
}

function notifyTone(s: NotifyStatus): string {
  if (s === "Failed") return "text-destructive";
  if (s === "Sent" || s === "Delivered" || s === "Read") return "text-success";
  return "text-muted-foreground";
}

function report(res: ActionResult) {
  if (res.ok) toast.success(res.message);
  else toast.error(res.error);
}

export function BookingCard({ booking: b, config, today }: { booking: AdminBooking; config: RescheduleConfig; today: string }) {
  const [pending, start] = useTransition();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [moving, setMoving] = useState(false);

  const run = (status: string) =>
    start(async () => {
      report(await setBookingStatusAction(b.bookingId, status));
      setConfirmCancel(false);
    });

  const isToday = b.date === today;
  const wa = `https://wa.me/91${b.phone}?text=${encodeURIComponent(`Hello ${b.customerName.split(" ")[0]}, this is Laxmi Hair Art Salon about your booking ${b.bookingId}.`)}`;

  return (
    <article className={cn("card-surface p-4 sm:p-5", pending && "opacity-70")} aria-busy={pending}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-4">
          <div className={cn("flex w-20 shrink-0 flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center", isToday ? "border-copper/50 bg-copper/10" : "bg-muted/50 border-hairline")}>
            <span className="text-muted-foreground text-[0.65rem] font-semibold tracking-wider uppercase">{isToday ? "Today" : formatDateShort(b.date)}</span>
            <span className="display text-xl leading-tight">{formatTime12(b.time).replace(" ", " ")}</span>
            <span className="text-muted-foreground text-[0.65rem]">to {formatTime12(b.endTime)}</span>
          </div>
          <div className="min-w-0">
            <p className="text-lg leading-tight font-semibold">{b.customerName}</p>
            <a href={`tel:+91${b.phone}`} className="text-muted-foreground hover:text-foreground text-sm underline-offset-2 hover:underline">
              +91 {b.phone}
            </a>
            <p className="mt-1.5 text-sm">{b.servicesText}</p>
            {b.notes && <p className="text-muted-foreground mt-1 text-sm italic">&ldquo;{b.notes}&rdquo;</p>}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <StatusBadge status={b.status} short />
          <p className="display text-2xl leading-none">{rupees(b.totalAmount)}</p>
        </div>
      </div>

      <div className="text-muted-foreground mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="font-mono">{b.bookingId}</span>
        <span>Barber: {b.barberName}</span>
        <span className={notifyTone(b.whatsappStatus)}>Owner alert: {b.whatsappStatus}</span>
        {b.customerConsent && <span className={notifyTone(b.customerMsgStatus)}>Customer msg: {b.customerMsgStatus}</span>}
      </div>

      <div className="border-hairline mt-4 flex flex-wrap gap-2 border-t pt-4">
        {b.status === "Pending" && (
          <>
            <Button size="sm" onClick={() => run("Confirmed")} disabled={pending}>
              {pending ? <Loader2Icon className="animate-spin" /> : <CheckIcon />} Confirm
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMoving(true)} disabled={pending}>
              <CalendarClockIcon /> Reschedule
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirmCancel(true)} disabled={pending} className="text-destructive">
              <XIcon /> Cancel
            </Button>
          </>
        )}
        {b.status === "Confirmed" && (
          <>
            <Button size="sm" onClick={() => run("Completed")} disabled={pending}>
              {pending ? <Loader2Icon className="animate-spin" /> : <CheckCheckIcon />} Mark completed
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMoving(true)} disabled={pending}>
              <CalendarClockIcon /> Reschedule
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirmCancel(true)} disabled={pending} className="text-destructive">
              <XIcon /> Cancel
            </Button>
          </>
        )}
        {b.status === "Completed" && (
          <Button size="sm" variant="outline" onClick={() => run("Confirmed")} disabled={pending}>
            <RotateCcwIcon /> Undo completed
          </Button>
        )}
        {b.status === "Cancelled" && (
          <Button size="sm" variant="outline" onClick={() => run("Confirmed")} disabled={pending}>
            <RotateCcwIcon /> Restore booking
          </Button>
        )}
        <span className="ml-auto flex gap-2">
          <Button asChild size="sm" variant="ghost" aria-label={`Call ${b.customerName}`}>
            <a href={`tel:+91${b.phone}`}>
              <PhoneIcon /> Call
            </a>
          </Button>
          <Button asChild size="sm" variant="ghost" aria-label={`WhatsApp ${b.customerName}`}>
            <a href={wa} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon className="size-4" /> Chat
            </a>
          </Button>
        </span>
      </div>

      <Dialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this booking?</DialogTitle>
            <DialogDescription>
              {b.customerName} - {formatDateShort(b.date)} at {formatTime12(b.time)}. The slot becomes available again{b.customerConsent ? " and the customer is told on WhatsApp" : ""}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmCancel(false)} disabled={pending}>
              Keep booking
            </Button>
            <Button variant="destructive" onClick={() => run("Cancelled")} disabled={pending}>
              {pending && <Loader2Icon className="animate-spin" />} Yes, cancel it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {moving && <RescheduleDialog booking={b} config={config} onClose={() => setMoving(false)} />}
    </article>
  );
}

function RescheduleDialog({ booking: b, config, onClose }: { booking: AdminBooking; config: RescheduleConfig; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [date, setDate] = useState(b.date);
  const [time, setTime] = useState("");
  const [refresh, setRefresh] = useState(0);
  const now = useMemo(() => nowIST(), []);
  const days = useMemo(() => publicDays(now, config.maxAdvanceDays, config.hours, config.holidays), [now, config]);

  const submit = () =>
    start(async () => {
      const res = await rescheduleBookingAction({ bookingId: b.bookingId, date, time });
      report(res);
      if (res.ok) onClose();
      else setRefresh((n) => n + 1);
    });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-x-hidden overflow-y-auto sm:max-w-xl [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>Reschedule booking</DialogTitle>
          <DialogDescription>
            {b.customerName} - currently {formatDateShort(b.date)} at {formatTime12(b.time)}. Pick a new date and time.
          </DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-5">
          <DateStrip
            days={days}
            value={date}
            today={now.date}
            onChange={(d) => {
              setDate(d);
              setTime("");
            }}
          />
          <SlotPicker date={date} serviceIds={b.serviceIds} value={time} onChange={setTime} refreshToken={refresh} onStale={() => setTime("")} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Close
          </Button>
          <Button onClick={submit} disabled={pending || !time}>
            {pending && <Loader2Icon className="animate-spin" />} Move booking
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
