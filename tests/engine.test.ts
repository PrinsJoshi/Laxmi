import { describe, expect, it } from "vitest";
import { barbersWorkingOn, computeSlots, getDayStatus, pickBarber, placeBooking, resolveServices, verifyPlacement } from "@/lib/booking/engine";
import { nowIST } from "@/lib/time";
import type { BookingRecord } from "@/lib/types";
import { MONDAY, NOW, TUESDAY, WEDNESDAY, rawBooking, settings } from "./helpers";

const now = nowIST(NOW); // Mon 7 Dec 2026 09:30 IST
const S = settings();
const asRecord = (over = {}, seq = 1): BookingRecord => ({ ...rawBooking(over), seq });

describe("day rules", () => {
  it("Tuesday is always closed, even if the admin tries to open it", () => {
    expect(getDayStatus(TUESDAY, S, now)).toMatchObject({ open: false, reason: "weekly_holiday" });
    const hacked = settings();
    hacked.hours[2] = { closed: false, open: "09:00", close: "22:00" };
    expect(getDayStatus(TUESDAY, hacked, now)).toMatchObject({ open: false, reason: "weekly_holiday" });
  });

  it("every Tuesday for the next year is closed", () => {
    for (let i = 0; i < 53; i++) {
      const d = new Date(Date.UTC(2026, 11, 8 + i * 7)).toISOString().slice(0, 10);
      expect(getDayStatus(d, { ...S, rules: { ...S.rules, maxAdvanceDays: 400 } }, now)).toMatchObject({ open: false });
    }
  });

  it("past dates and dates too far ahead are closed", () => {
    expect(getDayStatus("2026-12-06", S, now)).toMatchObject({ open: false, reason: "past" });
    expect(getDayStatus("2027-02-01", S, now)).toMatchObject({ open: false, reason: "too_far" });
    expect(getDayStatus("2026-02-30", S, now)).toMatchObject({ open: false, reason: "invalid" });
  });

  it("special holidays close the salon", () => {
    const withHoliday = settings({ holidays: [{ date: WEDNESDAY, reason: "Diwali" }] });
    expect(getDayStatus(WEDNESDAY, withHoliday, now)).toMatchObject({ open: false, reason: "holiday" });
  });

  it("normal days open 09:00-22:00", () => {
    expect(getDayStatus(WEDNESDAY, S, now)).toEqual({ open: true, openMin: 540, closeMin: 1320 });
  });
});

describe("slots", () => {
  it("25 minute service: 09:00 ... 21:30 every 15 minutes", () => {
    const { slots } = computeSlots({ date: WEDNESDAY, durationMin: 25, settings: S, bookings: [], now });
    expect(slots[0].time).toBe("09:00");
    expect(slots.at(-1)?.time).toBe("21:30"); // 21:30 + 25 = 21:55 <= 22:00
    expect(slots).toHaveLength(51);
    expect(slots.every((s) => s.available)).toBe(true);
  });

  it("long services never run past closing time", () => {
    const { slots } = computeSlots({ date: WEDNESDAY, durationMin: 60, settings: S, bookings: [], now });
    expect(slots.at(-1)?.time).toBe("21:00");
  });

  it("today hides slots inside the 30 minute lead time", () => {
    const { slots } = computeSlots({ date: MONDAY, durationMin: 25, settings: S, bookings: [], now });
    expect(slots[0].time).toBe("10:00"); // now 09:30 + 30 min
  });

  it("two barbers: a slot is bookable twice, then full", () => {
    const one = [asRecord({ barberId: "barber-1", time: "10:00" })];
    const two = [...one, asRecord({ barberId: "barber-2", time: "10:00" }, 2)];
    const at = (b: BookingRecord[]) => computeSlots({ date: WEDNESDAY, durationMin: 25, settings: S, bookings: b, now }).slots.find((s) => s.time === "10:00");
    expect(at(one)?.available).toBe(true);
    expect(at(two)?.available).toBe(false);
  });

  it("overlapping (not just identical) times count: 10:00-10:25 blocks 10:15 start", () => {
    const b = [asRecord({ barberId: "barber-1" }), asRecord({ barberId: "barber-2" }, 2)];
    const slots = computeSlots({ date: WEDNESDAY, durationMin: 25, settings: S, bookings: b, now }).slots;
    expect(slots.find((s) => s.time === "10:15")?.available).toBe(false);
    expect(slots.find((s) => s.time === "10:30")?.available).toBe(true); // 10:25 end
  });

  it("cancelled and rejected bookings free the slot", () => {
    const b = [asRecord({ status: "Cancelled" }), asRecord({ barberId: "barber-2", status: "Rejected" }, 2)];
    expect(computeSlots({ date: WEDNESDAY, durationMin: 25, settings: settings({ staff: [S.staff[0]] }), bookings: b, now }).slots.find((s) => s.time === "10:00")?.available).toBe(true);
  });

  it("inactive barber and barber day-off reduce capacity", () => {
    expect(barbersWorkingOn(WEDNESDAY, S.staff).map((b) => b.id)).toEqual(["barber-1", "barber-2"]);
    const off = S.staff.map((b) => (b.id === "barber-2" ? { ...b, offDays: [3] } : b)); // Wednesday off
    expect(barbersWorkingOn(WEDNESDAY, off).map((b) => b.id)).toEqual(["barber-1"]);
  });
});

describe("placement", () => {
  const base = { durationMin: 25, settings: S, bookings: [], now };
  it("accepts a valid slot and assigns a barber", () => {
    const r = placeBooking({ ...base, date: WEDNESDAY, time: "10:00" });
    expect(r.ok).toBe(true);
  });
  it("rejects Tuesday, past, outside hours, off-grid and too-soon times", () => {
    expect(placeBooking({ ...base, date: TUESDAY, time: "10:00" })).toMatchObject({ ok: false, error: "closed" });
    expect(placeBooking({ ...base, date: "2026-12-06", time: "10:00" })).toMatchObject({ ok: false, error: "past" });
    expect(placeBooking({ ...base, date: WEDNESDAY, time: "08:45" })).toMatchObject({ ok: false, error: "outside_hours" });
    expect(placeBooking({ ...base, date: WEDNESDAY, time: "21:45" })).toMatchObject({ ok: false, error: "outside_hours" });
    expect(placeBooking({ ...base, date: WEDNESDAY, time: "10:05" })).toMatchObject({ ok: false, error: "outside_hours" });
    expect(placeBooking({ ...base, date: MONDAY, time: "09:45" })).toMatchObject({ ok: false, error: "too_soon" });
  });
  it("best fit keeps the tight gap: picks the barber whose last job ends right before", () => {
    const day = [
      asRecord({ barberId: "barber-1", time: "09:00", endTime: "09:25", durationMin: 25 }),
      asRecord({ barberId: "barber-2", time: "09:00", endTime: "10:00", durationMin: 60 }, 2),
    ];
    // 10:00 start: barber-1 free since 09:25, barber-2 free since 10:00 -> barber-2 is the tighter fit
    expect(pickBarber(600, 625, S.staff.filter((b) => b.active), day)?.id).toBe("barber-2");
  });
});

describe("write-then-verify", () => {
  const oneBarber = settings({ staff: [S.staff[0]] });
  it("the earlier row keeps the slot, the later row loses", () => {
    const a = asRecord({ time: "11:00", endTime: "11:25" }, 5);
    const b = asRecord({ time: "11:10", endTime: "11:35" }, 6);
    const all = [a, b];
    expect(verifyPlacement(a, all, oneBarber).ok).toBe(true);
    expect(verifyPlacement(b, all, oneBarber).ok).toBe(false);
  });
  it("with two barbers the later row is moved to the free barber instead of rejected", () => {
    const a = asRecord({ time: "11:00", endTime: "11:25", barberId: "barber-1", barberName: "Barber 1" }, 5);
    const b = asRecord({ time: "11:00", endTime: "11:25", barberId: "barber-1", barberName: "Barber 1" }, 6);
    expect(verifyPlacement(b, [a, b], S)).toMatchObject({ ok: true, barberId: "barber-2" });
  });
  it("cancelled earlier rows do not block", () => {
    const a = asRecord({ time: "11:00", status: "Cancelled" }, 5);
    const b = asRecord({ time: "11:00" }, 6);
    expect(verifyPlacement(b, [a, b], oneBarber).ok).toBe(true);
  });
});

describe("services", () => {
  it("totals price and duration from SERVER config and sorts by menu order", () => {
    const r = resolveServices(["beard-trimming", "classic-haircut"], S);
    if ("missing" in r) throw new Error("unexpected");
    expect(r.totalAmount).toBe(200);
    expect(r.durationMin).toBe(40);
    expect(r.text).toBe("Classic Haircut, Beard Trimming");
  });
  it("flags starting prices", () => {
    const r = resolveServices(["hair-color"], S);
    if ("missing" in r) throw new Error("unexpected");
    expect(r.hasStartingPrice).toBe(true);
  });
  it("rejects unknown and inactive services", () => {
    const inactive = settings();
    inactive.services = inactive.services.map((s) => (s.id === "hair-spa" ? { ...s, active: false } : s));
    expect(resolveServices(["hair-spa"], inactive)).toEqual({ missing: ["hair-spa"] });
    expect(resolveServices(["nope"], S)).toEqual({ missing: ["nope"] });
  });
});
