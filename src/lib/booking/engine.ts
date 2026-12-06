/**
 * Pure availability engine - no I/O, fully unit-tested.
 *
 * Model: every booking occupies ONE barber for [start, start + totalDuration). A new booking
 * can be placed if at least one working barber has no overlapping booking. Barber choice is
 * "best fit" (the free barber whose previous appointment ends closest to the new start) so
 * the gaps left over stay as large as possible.
 */
import { WEEKLY_HOLIDAY } from "@/config/defaults";
import { diffDays, fromMinutes, isValidDate, toMinutes, weekdayOf, type IstNow } from "@/lib/time";
import {
  BLOCKING_STATUSES,
  type Barber,
  type BookingRecord,
  type SalonSettings,
  type Service,
} from "@/lib/types";

export type ClosedReason = "invalid" | "past" | "too_far" | "weekly_holiday" | "holiday" | "closed" | "no_staff";

export type DayStatus =
  | { open: true; openMin: number; closeMin: number }
  | { open: false; reason: ClosedReason; message: string };

export function getDayStatus(date: string, settings: SalonSettings, now: IstNow): DayStatus {
  if (!isValidDate(date)) return { open: false, reason: "invalid", message: "Invalid date" };
  if (date < now.date) return { open: false, reason: "past", message: "This date has already passed" };
  if (diffDays(now.date, date) > settings.rules.maxAdvanceDays) {
    return { open: false, reason: "too_far", message: `Bookings open up to ${settings.rules.maxAdvanceDays} days ahead` };
  }
  const weekday = weekdayOf(date);
  // Tuesday is hard-coded: it can never be opened, whatever the admin settings say.
  if (weekday === WEEKLY_HOLIDAY) return { open: false, reason: "weekly_holiday", message: "Closed every Tuesday" };
  const holiday = settings.holidays.find((h) => h.date === date);
  if (holiday) {
    return { open: false, reason: "holiday", message: holiday.reason ? `Closed - ${holiday.reason}` : "Salon closed on this date" };
  }
  const hours = settings.hours[weekday];
  if (!hours || hours.closed) return { open: false, reason: "closed", message: "Salon is closed on this day" };
  return { open: true, openMin: toMinutes(hours.open), closeMin: toMinutes(hours.close) };
}

export function barbersWorkingOn(date: string, staff: Barber[]): Barber[] {
  const weekday = weekdayOf(date);
  return staff.filter((b) => b.active && !b.offDays.includes(weekday));
}

export const isBlocking = (b: Pick<BookingRecord, "status">) => BLOCKING_STATUSES.includes(b.status);

export const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

interface Interval {
  start: number;
  end: number;
  barberId: string;
}

function toIntervals(bookings: BookingRecord[]): Interval[] {
  return bookings.map((b) => ({ start: toMinutes(b.time), end: toMinutes(b.time) + b.durationMin, barberId: b.barberId }));
}

/** Best-fit barber for [start, end), or null when everybody is busy. */
export function pickBarber(start: number, end: number, barbers: Barber[], dayBookings: BookingRecord[]): Barber | null {
  const intervals = toIntervals(dayBookings);
  let best: Barber | null = null;
  let bestPrevEnd = -2;
  for (const barber of barbers) {
    const mine = intervals.filter((i) => i.barberId === barber.id);
    if (mine.some((i) => overlaps(start, end, i.start, i.end))) continue;
    // the latest appointment that finishes at/before `start` - the closer, the tighter the packing
    const prevEnd = mine.reduce((acc, i) => (i.end <= start && i.end > acc ? i.end : acc), -1);
    if (prevEnd > bestPrevEnd) {
      best = barber;
      bestPrevEnd = prevEnd;
    }
  }
  return best;
}

export function bookingsOnDate(bookings: BookingRecord[], date: string, excludeBookingId?: string): BookingRecord[] {
  return bookings.filter((b) => b.date === date && isBlocking(b) && b.bookingId !== excludeBookingId);
}

export interface Slot {
  time: string;
  available: boolean;
}

export interface ComputeSlotsArgs {
  date: string;
  durationMin: number;
  settings: SalonSettings;
  bookings: BookingRecord[];
  now: IstNow;
  excludeBookingId?: string;
  /** admins may reschedule into the lead-time window */
  ignoreLeadTime?: boolean;
}

export interface SlotsResult {
  day: DayStatus;
  slots: Slot[];
}

export function computeSlots(args: ComputeSlotsArgs): SlotsResult {
  const { date, durationMin, settings, bookings, now, excludeBookingId, ignoreLeadTime } = args;
  const day = getDayStatus(date, settings, now);
  if (!day.open) return { day, slots: [] };

  const barbers = barbersWorkingOn(date, settings.staff);
  if (barbers.length === 0) {
    return { day: { open: false, reason: "no_staff", message: "No barber available on this day" }, slots: [] };
  }

  const dayBookings = bookingsOnDate(bookings, date, excludeBookingId);
  const step = settings.rules.slotIntervalMin;
  const earliestToday = ignoreLeadTime ? now.minutes : now.minutes + settings.rules.leadTimeMin;
  const slots: Slot[] = [];
  for (let start = day.openMin; start + durationMin <= day.closeMin; start += step) {
    if (date === now.date && start < earliestToday) continue; // already gone / too soon
    const free = pickBarber(start, start + durationMin, barbers, dayBookings);
    slots.push({ time: fromMinutes(start), available: free !== null });
  }
  return { day, slots };
}

export type PlacementError = "closed" | "past" | "outside_hours" | "slot_taken" | "too_soon";

export interface PlacementArgs {
  date: string;
  time: string;
  durationMin: number;
  settings: SalonSettings;
  bookings: BookingRecord[];
  now: IstNow;
  excludeBookingId?: string;
  ignoreLeadTime?: boolean;
}

/** Validates a concrete (date, time, duration) and picks the barber. Used by create & reschedule. */
export function placeBooking(
  args: PlacementArgs
): { ok: true; barber: Barber; start: number; end: number } | { ok: false; error: PlacementError; message: string } {
  const { date, time, durationMin, settings, bookings, now, excludeBookingId, ignoreLeadTime } = args;
  const day = getDayStatus(date, settings, now);
  if (!day.open) {
    return { ok: false, error: day.reason === "past" ? "past" : "closed", message: day.message };
  }
  const start = toMinutes(time);
  const end = start + durationMin;
  if (start < day.openMin || end > day.closeMin) {
    return { ok: false, error: "outside_hours", message: "That time is outside our working hours" };
  }
  if ((start - day.openMin) % settings.rules.slotIntervalMin !== 0) {
    return { ok: false, error: "outside_hours", message: "Please choose one of the listed time slots" };
  }
  if (date === now.date) {
    const earliest = ignoreLeadTime ? now.minutes : now.minutes + settings.rules.leadTimeMin;
    if (start < earliest) return { ok: false, error: "too_soon", message: "That time is too soon - please pick a later slot" };
  }
  const barbers = barbersWorkingOn(date, settings.staff);
  const barber = pickBarber(start, end, barbers, bookingsOnDate(bookings, date, excludeBookingId));
  if (!barber) return { ok: false, error: "slot_taken", message: "Sorry, that slot was just taken. Please choose another time." };
  return { ok: true, barber, start, end };
}

/**
 * Write-then-verify. After a booking row has been appended, the row ORDER is the tie-breaker:
 * only bookings that sit above it count as "earlier". If the placement no longer fits against
 * the earlier ones, try another barber, otherwise the caller must reject (and release) it.
 */
export function verifyPlacement(
  record: BookingRecord,
  all: BookingRecord[],
  settings: SalonSettings
): { ok: true; barberId: string; barberName: string } | { ok: false } {
  const earlier = all.filter((b) => b.seq < record.seq && b.bookingId !== record.bookingId && b.date === record.date && isBlocking(b));
  const start = toMinutes(record.time);
  const end = start + record.durationMin;
  const intervals = toIntervals(earlier);
  const mineFree = !intervals.some((i) => i.barberId === record.barberId && overlaps(start, end, i.start, i.end));
  if (mineFree) return { ok: true, barberId: record.barberId, barberName: record.barberName };
  const alt = pickBarber(start, end, barbersWorkingOn(record.date, settings.staff), earlier);
  if (alt) return { ok: true, barberId: alt.id, barberName: alt.name };
  return { ok: false };
}

/* ---------- services ---------- */

export interface ResolvedServices {
  services: Service[];
  totalAmount: number;
  durationMin: number;
  text: string;
  /** true when at least one service is "starting at" priced */
  hasStartingPrice: boolean;
}

/** Resolves ids against the active services in settings (price/duration always come from the server config). */
export function resolveServices(ids: string[], settings: SalonSettings): ResolvedServices | { missing: string[] } {
  const byId = new Map(settings.services.filter((s) => s.active).map((s) => [s.id, s]));
  const missing = ids.filter((id) => !byId.has(id));
  if (missing.length) return { missing };
  const services = ids
    .map((id) => byId.get(id) as Service)
    .sort((a, b) => a.sort - b.sort);
  return {
    services,
    totalAmount: services.reduce((sum, s) => sum + s.price, 0),
    durationMin: services.reduce((sum, s) => sum + s.durationMin, 0),
    text: services.map((s) => s.name).join(", "),
    hasStartingPrice: services.some((s) => s.priceFrom),
  };
}
