import "server-only";
import crypto from "node:crypto";
import { withLock } from "@/lib/mutex";
import { fromMinutes, nowIST, toMinutes } from "@/lib/time";
import {
  BOOKING_ID_ALPHABET,
  type CreateBookingInput,
} from "@/lib/validation";
import {
  barbersWorkingOn,
  bookingsOnDate,
  isBlocking,
  overlaps,
  pickBarber,
  placeBooking,
  resolveServices,
  verifyPlacement,
} from "@/lib/booking/engine";
import type { BookingRecord, BookingStatus, NewBookingRecord, SalonSettings, Store } from "@/lib/types";

export interface Deps {
  store: Store;
  settings: SalonSettings;
  /** injectable clock for tests */
  now?: () => Date;
}

export type ErrorCode =
  | "UNKNOWN_SERVICE"
  | "CLOSED"
  | "PAST"
  | "OUTSIDE_HOURS"
  | "TOO_SOON"
  | "SLOT_TAKEN"
  | "SELF_OVERLAP"
  | "LIMIT"
  | "NOT_FOUND"
  | "INVALID_STATE";

export interface Failure {
  ok: false;
  code: ErrorCode;
  message: string;
  status: number;
}
const fail = (code: ErrorCode, message: string, status = 409): Failure => ({ ok: false, code, message, status });

export interface BookingSuccess {
  ok: true;
  booking: BookingRecord;
  /** true when this request was recognised as a repeat of an earlier one (no new booking made) */
  replay: boolean;
}

export function generateBookingId(date = new Date()): string {
  const ist = nowIST(date).date; // YYYY-MM-DD
  const yymmdd = ist.slice(2, 4) + ist.slice(5, 7) + ist.slice(8, 10);
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += BOOKING_ID_ALPHABET[crypto.randomInt(BOOKING_ID_ALPHABET.length)];
  return `LHA-${yymmdd}-${suffix}`;
}

const isLive = (b: Pick<BookingRecord, "status">) => b.status === "Pending" || b.status === "Confirmed";

function sameRequest(b: BookingRecord, input: CreateBookingInput) {
  return (
    b.phone === input.phone &&
    b.date === input.date &&
    b.time === input.time &&
    b.status !== "Rejected" &&
    b.status !== "Cancelled" &&
    [...b.serviceIds].sort().join() === [...input.serviceIds].sort().join()
  );
}

const placementStatus = { closed: 409, past: 409, outside_hours: 400, slot_taken: 409, too_soon: 409 } as const;
const placementCode = {
  closed: "CLOSED",
  past: "PAST",
  outside_hours: "OUTSIDE_HOURS",
  slot_taken: "SLOT_TAKEN",
  too_soon: "TOO_SOON",
} as const;

/* ======================================================================================
 * CREATE
 *
 * Concurrency design (Google Sheets has no transactions, and serverless functions run in
 * many instances at once, so an in-memory lock alone is not enough):
 *   1. per-date in-process mutex  -> serialises requests that land on the same instance
 *   2. write-then-verify          -> append the row first, then re-check against every row
 *      ABOVE it. Row order is a total order maintained by the sheet, so of two racing
 *      requests the later row always sees the earlier one and backs off.
 *   3. idempotency key            -> a retried/double-clicked request returns the first booking
 * ==================================================================================== */
export async function createBooking(input: CreateBookingInput, deps: Deps): Promise<BookingSuccess | Failure> {
  const { store, settings } = deps;
  const clock = deps.now ?? (() => new Date());

  const resolved = resolveServices(input.serviceIds, settings);
  if ("missing" in resolved) return fail("UNKNOWN_SERVICE", "One of the selected services is no longer available.", 400);

  return withLock(`booking-date:${input.date}`, async () => {
    const now = nowIST(clock());
    const all = await store.listBookings();

    // --- idempotency / duplicate submission -------------------------------------------
    const byKey = all.find((b) => b.idempotencyKey === input.idempotencyKey && b.status !== "Rejected");
    if (byKey) return { ok: true as const, booking: byKey, replay: true };
    const sameAgain = all.find((b) => sameRequest(b, input));
    if (sameAgain) return { ok: true as const, booking: sameAgain, replay: true };

    // --- abuse guards ------------------------------------------------------------------
    const mine = all.filter((b) => b.phone === input.phone && isLive(b) && b.date >= now.date);
    if (mine.length >= settings.rules.maxActivePerPhone) {
      return fail(
        "LIMIT",
        `You already have ${mine.length} upcoming bookings. Please visit/complete them or call us to book more.`,
        429
      );
    }
    const start = toMinutes(input.time);
    const end = start + resolved.durationMin;
    if (mine.some((b) => b.date === input.date && overlaps(start, end, toMinutes(b.time), toMinutes(b.time) + b.durationMin))) {
      return fail("SELF_OVERLAP", "You already have an appointment that overlaps with this time.");
    }

    // --- placement (server-side availability) -------------------------------------------
    const placed = placeBooking({
      date: input.date,
      time: input.time,
      durationMin: resolved.durationMin,
      settings,
      bookings: all,
      now,
    });
    if (!placed.ok) return fail(placementCode[placed.error], placed.message, placementStatus[placed.error]);

    // --- unique id ----------------------------------------------------------------------
    const taken = new Set(all.map((b) => b.bookingId));
    let bookingId = generateBookingId(clock());
    for (let i = 0; i < 8 && taken.has(bookingId); i++) bookingId = generateBookingId(clock());

    const consent = Boolean(input.consent && settings.whatsapp.customerNotifications);
    const record: NewBookingRecord = {
      bookingId,
      customerName: input.customerName,
      phone: input.phone,
      servicesText: resolved.text,
      serviceIds: resolved.services.map((s) => s.id),
      totalAmount: resolved.totalAmount,
      date: input.date,
      time: input.time,
      endTime: fromMinutes(placed.end),
      durationMin: resolved.durationMin,
      barberId: placed.barber.id,
      barberName: placed.barber.name,
      status: settings.rules.autoConfirm ? "Confirmed" : "Pending",
      whatsappStatus: "Pending",
      customerMsgStatus: consent ? "Pending" : "Skipped",
      createdAt: now.iso,
      updatedAt: now.iso,
      notes: input.notes,
      idempotencyKey: input.idempotencyKey,
      customerConsent: consent,
    };

    // --- write, then verify -------------------------------------------------------------
    const saved = await store.appendBooking(record);
    const expectedSeq = all.length ? Math.max(...all.map((b) => b.seq)) + 1 : store.driver === "sheets" ? 2 : 1;
    // if nobody appended in between, what we read is still the complete picture
    const view = saved.seq === expectedSeq ? [...all, saved] : await store.listBookings();

    const earlierSameKey = view.find(
      (b) => b.seq < saved.seq && b.idempotencyKey === input.idempotencyKey && b.bookingId !== saved.bookingId && b.status !== "Rejected"
    );
    if (earlierSameKey) {
      await store.updateBooking(saved.bookingId, { status: "Rejected", notes: "Auto-rejected: duplicate request", updatedAt: nowIST(clock()).iso });
      return { ok: true as const, booking: earlierSameKey, replay: true };
    }

    const verdict = verifyPlacement(saved, view, settings);
    if (!verdict.ok) {
      await store.updateBooking(saved.bookingId, { status: "Rejected", notes: "Auto-rejected: slot taken by a simultaneous booking", updatedAt: nowIST(clock()).iso });
      return fail("SLOT_TAKEN", "Sorry, that slot was just taken by another customer. Please choose another time.");
    }
    if (verdict.barberId !== saved.barberId) {
      const updated = await store.updateBooking(saved.bookingId, { barberId: verdict.barberId, barberName: verdict.barberName });
      return { ok: true as const, booking: updated ?? { ...saved, barberId: verdict.barberId, barberName: verdict.barberName }, replay: false };
    }
    return { ok: true as const, booking: saved, replay: false };
  });
}

/* ======================================================================================
 * STATUS CHANGES (admin)
 * ==================================================================================== */
const TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  Pending: ["Confirmed", "Cancelled", "Completed"],
  Confirmed: ["Completed", "Cancelled", "Pending"],
  Completed: ["Confirmed"],
  Cancelled: ["Pending", "Confirmed"],
  Rejected: [],
};

export async function setBookingStatus(
  bookingId: string,
  next: Exclude<BookingStatus, "Rejected">,
  deps: Deps
): Promise<{ ok: true; booking: BookingRecord } | Failure> {
  const { store, settings } = deps;
  const clock = deps.now ?? (() => new Date());
  const all = await store.listBookings();
  const current = all.find((b) => b.bookingId === bookingId);
  if (!current) return fail("NOT_FOUND", "Booking not found.", 404);
  if (current.status === next) return { ok: true, booking: current };
  if (!TRANSITIONS[current.status].includes(next)) {
    return fail("INVALID_STATE", `A ${current.status.toLowerCase()} booking cannot be set to ${next.toLowerCase()}.`);
  }

  const patch: Partial<NewBookingRecord> = { status: next, updatedAt: nowIST(clock()).iso };

  // re-opening a cancelled booking must re-claim the slot
  if (current.status === "Cancelled") {
    return withLock(`booking-date:${current.date}`, async () => {
      const fresh = await store.listBookings();
      const placed = placeBooking({
        date: current.date,
        time: current.time,
        durationMin: current.durationMin,
        settings,
        bookings: fresh,
        now: nowIST(clock()),
        excludeBookingId: current.bookingId,
        ignoreLeadTime: true,
      });
      if (!placed.ok) return fail("SLOT_TAKEN", "That slot is no longer free. Reschedule the booking to a new time instead.");
      const updated = await store.updateBooking(bookingId, { ...patch, barberId: placed.barber.id, barberName: placed.barber.name });
      return updated ? { ok: true as const, booking: updated } : fail("NOT_FOUND", "Booking not found.", 404);
    });
  }

  const updated = await store.updateBooking(bookingId, patch);
  return updated ? { ok: true, booking: updated } : fail("NOT_FOUND", "Booking not found.", 404);
}

/* ======================================================================================
 * RESCHEDULE (admin)
 * ==================================================================================== */
export async function rescheduleBooking(
  bookingId: string,
  date: string,
  time: string,
  deps: Deps
): Promise<{ ok: true; booking: BookingRecord } | Failure> {
  const { store, settings } = deps;
  const clock = deps.now ?? (() => new Date());
  const snapshot = (await store.listBookings()).find((b) => b.bookingId === bookingId);
  if (!snapshot) return fail("NOT_FOUND", "Booking not found.", 404);

  const keys = [...new Set([snapshot.date, date])].sort().map((d) => `booking-date:${d}`);
  const run = async (): Promise<{ ok: true; booking: BookingRecord } | Failure> => {
    const all = await store.listBookings();
    const current = all.find((b) => b.bookingId === bookingId);
    if (!current) return fail("NOT_FOUND", "Booking not found.", 404);
    if (!isLive(current)) return fail("INVALID_STATE", "Only pending or confirmed bookings can be rescheduled.");

    const now = nowIST(clock());
    const placed = placeBooking({
      date,
      time,
      durationMin: current.durationMin,
      settings,
      bookings: all,
      now,
      excludeBookingId: bookingId,
      ignoreLeadTime: true,
    });
    if (!placed.ok) return fail(placementCode[placed.error], placed.message, placementStatus[placed.error]);

    const previous = { date: current.date, time: current.time, endTime: current.endTime, barberId: current.barberId, barberName: current.barberName };
    const moved = await store.updateBooking(bookingId, {
      date,
      time,
      endTime: fromMinutes(placed.end),
      barberId: placed.barber.id,
      barberName: placed.barber.name,
      updatedAt: now.iso,
    });
    if (!moved) return fail("NOT_FOUND", "Booking not found.", 404);

    // post-write check against EVERY other booking (a customer may have booked the slot meanwhile)
    const after = await store.listBookings();
    const others = bookingsOnDate(after, date, bookingId);
    const barbers = barbersWorkingOn(date, settings.staff);
    const myStart = toMinutes(time);
    const myEnd = myStart + current.durationMin;
    const keep = pickBarber(myStart, myEnd, barbers.filter((b) => b.id === moved.barberId), others);
    if (keep) return { ok: true, booking: moved };
    const alt = pickBarber(myStart, myEnd, barbers, others);
    if (alt) {
      const fixed = await store.updateBooking(bookingId, { barberId: alt.id, barberName: alt.name });
      return { ok: true, booking: fixed ?? moved };
    }
    await store.updateBooking(bookingId, { ...previous, updatedAt: nowIST(clock()).iso });
    return fail("SLOT_TAKEN", "That slot was just taken. The booking was left at its original time.");
  };

  // acquire locks in sorted order to avoid deadlocks when moving across dates
  const nest = (i: number): Promise<{ ok: true; booking: BookingRecord } | Failure> =>
    i >= keys.length ? run() : withLock(keys[i], () => nest(i + 1));
  return nest(0);
}

/* ======================================================================================
 * PUBLIC VIEWS
 * ==================================================================================== */
export interface PublicBooking {
  bookingId: string;
  firstName: string;
  phoneMasked: string;
  services: string[];
  totalAmount: number;
  date: string;
  time: string;
  endTime: string;
  durationMin: number;
  barberName: string;
  status: BookingStatus;
  createdAt: string;
  notes: string;
}

export function maskPhone(phone: string): string {
  return phone.length >= 4 ? `${"•".repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}` : phone;
}

export function toPublicBooking(b: BookingRecord): PublicBooking {
  return {
    bookingId: b.bookingId,
    firstName: b.customerName.split(/\s+/)[0] ?? "",
    phoneMasked: maskPhone(b.phone),
    services: b.servicesText.split(", ").filter(Boolean),
    totalAmount: b.totalAmount,
    date: b.date,
    time: b.time,
    endTime: b.endTime,
    durationMin: b.durationMin,
    barberName: b.barberName,
    status: b.status === "Rejected" ? "Cancelled" : b.status,
    createdAt: b.createdAt,
    notes: b.notes,
  };
}

/** Booking lookup for customers: needs BOTH the booking id and the phone number it was made with. */
export async function findBookingForCustomer(bookingId: string, phone: string, store: Store): Promise<BookingRecord | null> {
  const all = await store.listBookings();
  const b = all.find((x) => x.bookingId === bookingId);
  if (!b || b.phone !== phone) return null;
  return b;
}

export { isBlocking };
