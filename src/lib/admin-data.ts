import "server-only";
import type { AdminBooking, RescheduleConfig } from "@/components/admin/booking-card";
import type { BookingRecord, SalonSettings } from "@/lib/types";

export function toAdminBooking(b: BookingRecord): AdminBooking {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { idempotencyKey, ...rest } = b;
  return rest;
}

export function rescheduleConfig(s: SalonSettings): RescheduleConfig {
  return { hours: s.hours, holidays: s.holidays, maxAdvanceDays: s.rules.maxAdvanceDays };
}

export const byDateTimeAsc = (a: BookingRecord, b: BookingRecord) => (a.date + a.time).localeCompare(b.date + b.time) || a.seq - b.seq;
export const byDateTimeDesc = (a: BookingRecord, b: BookingRecord) => byDateTimeAsc(b, a);

export const isLive = (b: BookingRecord) => b.status === "Pending" || b.status === "Confirmed";
