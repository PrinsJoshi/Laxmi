import { describe, expect, it, vi } from "vitest";
import {
  createBooking,
  findBookingForCustomer,
  rescheduleBooking,
  setBookingStatus,
  toPublicBooking,
  type Deps,
} from "@/lib/booking/service";
import { MONDAY, TUESDAY, WEDNESDAY, clock, input, jittery, newStore, rawBooking, settings } from "./helpers";

const deps = (over: Partial<Deps> = {}): Deps => ({ store: newStore(), settings: settings(), now: clock, ...over });

describe("createBooking - happy path", () => {
  it("saves a Pending booking with server-calculated totals and a barber", async () => {
    const d = deps();
    const r = await createBooking(input({ serviceIds: ["premium-haircut", "beard-trimming"] }), d);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.replay).toBe(false);
    expect(r.booking).toMatchObject({
      status: "Pending",
      totalAmount: 260, // 180 + 80
      durationMin: 55, // 40 + 15
      time: "10:00",
      endTime: "10:55",
      whatsappStatus: "Pending",
    });
    expect(r.booking.bookingId).toMatch(/^LHA-261207-[A-Z2-9]{4}$/);
    expect(["Barber 1", "Barber 2"]).toContain(r.booking.barberName);
    expect(await d.store.listBookings()).toHaveLength(1);
  });

  it("auto-confirm setting skips Pending", async () => {
    const s = settings();
    s.rules.autoConfirm = true;
    const r = await createBooking(input(), deps({ settings: s }));
    expect(r.ok && r.booking.status).toBe("Confirmed");
  });

  it("customer consent is only stored when customer WhatsApp is enabled", async () => {
    const off = await createBooking(input({ consent: true }), deps());
    expect(off.ok && off.booking.customerConsent).toBe(false);
    const s = settings();
    s.whatsapp.customerNotifications = true;
    const on = await createBooking(input({ consent: true }), deps({ settings: s }));
    expect(on.ok && on.booking.customerConsent).toBe(true);
    expect(on.ok && on.booking.customerMsgStatus).toBe("Pending");
  });
});

describe("createBooking - rules", () => {
  it("never allows Tuesday", async () => {
    const r = await createBooking(input({ date: TUESDAY }), deps());
    expect(r).toMatchObject({ ok: false, code: "CLOSED" });
  });
  it("rejects past dates, outside-hours and unknown services", async () => {
    expect(await createBooking(input({ date: "2026-12-06" }), deps())).toMatchObject({ ok: false, code: "PAST" });
    expect(await createBooking(input({ time: "08:00" }), deps())).toMatchObject({ ok: false, code: "OUTSIDE_HOURS" });
    expect(await createBooking(input({ time: "21:45" }), deps())).toMatchObject({ ok: false, code: "OUTSIDE_HOURS" });
    expect(await createBooking(input({ serviceIds: ["haircut-of-doom"] }), deps())).toMatchObject({ ok: false, code: "UNKNOWN_SERVICE" });
  });
  it("rejects a same-day slot inside the lead time", async () => {
    expect(await createBooking(input({ date: MONDAY, time: "09:45" }), deps())).toMatchObject({ ok: false, code: "TOO_SOON" });
  });
  it("limits upcoming bookings per phone number", async () => {
    const d = deps();
    const times = ["10:00", "12:00", "14:00"];
    for (const time of times) expect((await createBooking(input({ time }), d)).ok).toBe(true);
    expect(await createBooking(input({ time: "16:00" }), d)).toMatchObject({ ok: false, code: "LIMIT", status: 429 });
  });
  it("one phone cannot hold two overlapping slots", async () => {
    const d = deps();
    await createBooking(input({ time: "10:00" }), d);
    expect(await createBooking(input({ time: "10:15", serviceIds: ["beard-trimming"] }), d)).toMatchObject({ ok: false, code: "SELF_OVERLAP" });
  });
});

describe("duplicate booking protection", () => {
  it("same idempotency key -> same booking, only one row", async () => {
    const d = deps();
    const body = input();
    const a = await createBooking(body, d);
    const b = await createBooking(body, d);
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(b.replay).toBe(true);
    expect(b.booking.bookingId).toBe(a.booking.bookingId);
    expect(await d.store.listBookings()).toHaveLength(1);
  });

  it("double-click race (same key sent 5x in parallel) creates exactly one booking", async () => {
    const d = deps({ store: jittery(newStore()) });
    const body = input();
    const results = await Promise.all(Array.from({ length: 5 }, () => createBooking(body, d)));
    expect(results.every((r) => r.ok)).toBe(true);
    const ids = new Set(results.map((r) => r.ok && r.booking.bookingId));
    expect(ids.size).toBe(1);
    expect((await d.store.listBookings()).filter((b) => b.status !== "Rejected")).toHaveLength(1);
  });

  it("page reload (new key, identical details) returns the existing booking instead of a second one", async () => {
    const d = deps();
    const first = await createBooking(input({ phone: "9111111111" }), d);
    const again = await createBooking(input({ phone: "9111111111" }), d);
    expect(first.ok && again.ok).toBe(true);
    expect(again.ok && again.replay).toBe(true);
    expect(await d.store.listBookings()).toHaveLength(1);
  });
});

describe("capacity & double booking", () => {
  it("2 barbers: two customers can take the same slot, the third is told it is taken", async () => {
    const d = deps();
    const a = await createBooking(input({ phone: "9000000001" }), d);
    const b = await createBooking(input({ phone: "9000000002" }), d);
    const c = await createBooking(input({ phone: "9000000003" }), d);
    expect(a.ok && b.ok).toBe(true);
    expect(a.ok && b.ok && a.booking.barberId !== b.booking.barberId).toBe(true);
    expect(c).toMatchObject({ ok: false, code: "SLOT_TAKEN" });
  });

  it("20 simultaneous customers for one slot -> exactly 2 succeed (one per barber) on a single instance", async () => {
    const d = deps({ store: jittery(newStore()) });
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => createBooking(input({ phone: `98000000${String(i).padStart(2, "0")}` }), d))
    );
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(results.filter((r) => !r.ok && r.code === "SLOT_TAKEN")).toHaveLength(18);
  });

  it("two separate server instances (separate in-memory locks!) racing for one slot never double-book", async () => {
    // Simulates Vercel running two lambdas: each gets its own copy of the module (and mutex) but
    // they share the one database. Only the write-then-verify step can protect us here.
    for (let round = 0; round < 15; round++) {
      vi.resetModules();
      const instA = await import("@/lib/booking/service");
      vi.resetModules();
      const instB = await import("@/lib/booking/service");
      const store = jittery(newStore(), 6);
      const s = settings({ staff: [settings().staff[0]] }); // ONE barber -> exactly one winner
      const calls = Array.from({ length: 8 }, (_, i) =>
        (i % 2 ? instA : instB).createBooking(input({ phone: `97000000${String(i).padStart(2, "0")}` }), { store, settings: s, now: clock })
      );
      const results = await Promise.all(calls);
      const winners = results.filter((r) => r.ok);
      expect(winners, `round ${round}`).toHaveLength(1);
      const live = (await store.listBookings()).filter((b) => b.status !== "Rejected");
      expect(live, `round ${round}`).toHaveLength(1);
    }
  });

  it("cancelled bookings release the slot", async () => {
    const d = deps({ settings: settings({ staff: [settings().staff[0]] }) });
    const a = await createBooking(input({ phone: "9000000001" }), d);
    if (!a.ok) throw new Error("setup");
    expect(await createBooking(input({ phone: "9000000002" }), d)).toMatchObject({ ok: false, code: "SLOT_TAKEN" });
    await setBookingStatus(a.booking.bookingId, "Cancelled", d);
    expect((await createBooking(input({ phone: "9000000002" }), d)).ok).toBe(true);
  });
});

describe("admin: status changes", () => {
  it("confirm -> complete, and invalid transitions are refused", async () => {
    const d = deps();
    const r = await createBooking(input(), d);
    if (!r.ok) throw new Error("setup");
    const id = r.booking.bookingId;
    expect(await setBookingStatus(id, "Confirmed", d)).toMatchObject({ ok: true, booking: { status: "Confirmed" } });
    expect(await setBookingStatus(id, "Completed", d)).toMatchObject({ ok: true, booking: { status: "Completed" } });
    expect(await setBookingStatus(id, "Cancelled", d)).toMatchObject({ ok: false, code: "INVALID_STATE" });
    expect(await setBookingStatus("LHA-000000-AAAA", "Confirmed", d)).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });

  it("re-opening a cancelled booking fails if someone took the slot meanwhile", async () => {
    const d = deps({ settings: settings({ staff: [settings().staff[0]] }) });
    const a = await createBooking(input({ phone: "9000000001" }), d);
    if (!a.ok) throw new Error("setup");
    await setBookingStatus(a.booking.bookingId, "Cancelled", d);
    await createBooking(input({ phone: "9000000002" }), d); // takes the slot
    expect(await setBookingStatus(a.booking.bookingId, "Confirmed", d)).toMatchObject({ ok: false, code: "SLOT_TAKEN" });
  });
});

describe("admin: reschedule", () => {
  it("moves a booking to a free slot", async () => {
    const d = deps();
    const r = await createBooking(input(), d);
    if (!r.ok) throw new Error("setup");
    const moved = await rescheduleBooking(r.booking.bookingId, WEDNESDAY, "15:30", d);
    expect(moved).toMatchObject({ ok: true, booking: { time: "15:30", endTime: "15:55", date: WEDNESDAY } });
  });
  it("refuses Tuesday and a full slot, leaving the booking untouched", async () => {
    const d = deps({ settings: settings({ staff: [settings().staff[0]] }) });
    const a = await createBooking(input({ phone: "9000000001", time: "10:00" }), d);
    const b = await createBooking(input({ phone: "9000000002", time: "12:00" }), d);
    if (!a.ok || !b.ok) throw new Error("setup");
    expect(await rescheduleBooking(b.booking.bookingId, TUESDAY, "12:00", d)).toMatchObject({ ok: false, code: "CLOSED" });
    expect(await rescheduleBooking(b.booking.bookingId, WEDNESDAY, "10:00", d)).toMatchObject({ ok: false, code: "SLOT_TAKEN" });
    const stored = (await d.store.listBookings()).find((x) => x.bookingId === b.booking.bookingId);
    expect(stored?.time).toBe("12:00");
  });
  it("can move a booking within its own current slot range (it does not collide with itself)", async () => {
    const d = deps({ settings: settings({ staff: [settings().staff[0]] }) });
    const a = await createBooking(input({ time: "10:00", serviceIds: ["premium-haircut"] }), d);
    if (!a.ok) throw new Error("setup");
    expect(await rescheduleBooking(a.booking.bookingId, WEDNESDAY, "10:15", d)).toMatchObject({ ok: true });
  });
});

describe("tracking & privacy", () => {
  it("needs both booking id and the matching phone number", async () => {
    const d = deps();
    const r = await createBooking(input({ phone: "9812345678", customerName: "Amit Kumar Singh" }), d);
    if (!r.ok) throw new Error("setup");
    expect(await findBookingForCustomer(r.booking.bookingId, "9812345678", d.store)).not.toBeNull();
    expect(await findBookingForCustomer(r.booking.bookingId, "9999999999", d.store)).toBeNull();
    expect(await findBookingForCustomer("LHA-000000-AAAA", "9812345678", d.store)).toBeNull();
  });
  it("public view hides the full phone number and surname", async () => {
    const d = deps();
    const r = await createBooking(input({ phone: "9812345678", customerName: "Amit Kumar Singh" }), d);
    if (!r.ok) throw new Error("setup");
    const pub = toPublicBooking(r.booking);
    expect(pub.firstName).toBe("Amit");
    expect(pub.phoneMasked).toBe("••••••5678");
    expect(JSON.stringify(pub)).not.toContain("9812345678");
    expect(JSON.stringify(pub)).not.toContain("Singh");
  });
  it("rejected bookings are shown to customers as cancelled", () => {
    expect(toPublicBooking({ ...rawBooking(), seq: 1, status: "Rejected" }).status).toBe("Cancelled");
  });
});
