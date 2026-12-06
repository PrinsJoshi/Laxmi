import { describe, expect, it } from "vitest";
import { BOOKING_ID_RE, createBookingSchema, normalizeIndianPhone, trackSchema } from "@/lib/validation";
import { generateBookingId } from "@/lib/booking/service";
import { input } from "./helpers";

describe("phone", () => {
  it("normalises common Indian formats", () => {
    expect(normalizeIndianPhone("98765 43210")).toBe("9876543210");
    expect(normalizeIndianPhone("+91 98765-43210")).toBe("9876543210");
    expect(normalizeIndianPhone("09876543210")).toBe("9876543210");
  });
  it("rejects invalid numbers", () => {
    for (const bad of ["12345", "5876543210", "98765432101", "abcdefghij", ""]) expect(normalizeIndianPhone(bad)).toBeNull();
  });
});

describe("createBookingSchema", () => {
  it("accepts a valid booking", () => {
    expect(createBookingSchema.safeParse(input()).success).toBe(true);
  });
  it("accepts Hindi names", () => {
    expect(createBookingSchema.safeParse(input({ customerName: "राहुल शर्मा" })).success).toBe(true);
  });
  it("rejects bad input", () => {
    const bad = [
      { phone: "12345" },
      { customerName: "R" },
      { customerName: "<script>alert(1)</script>" },
      { serviceIds: [] },
      { serviceIds: ["a", "a"] },
      { date: "2026-02-30" },
      { time: "25:00" },
      { idempotencyKey: "short" },
      { website: "http://spam.example" },
    ];
    for (const patch of bad) expect(createBookingSchema.safeParse(input(patch as never)).success, JSON.stringify(patch)).toBe(false);
  });
  it("neutralises spreadsheet formulas in notes and caps length", () => {
    const ok = createBookingSchema.parse(input({ notes: "=HYPERLINK(\"http://evil\",\"x\")" }));
    expect(ok.notes.startsWith("=")).toBe(false);
    expect(createBookingSchema.safeParse(input({ notes: "x".repeat(301) })).success).toBe(false);
  });
});

describe("booking ids", () => {
  it("follow LHA-YYMMDD-XXXX and avoid look-alike characters", () => {
    for (let i = 0; i < 200; i++) expect(generateBookingId(new Date("2026-12-07T04:00:00Z"))).toMatch(BOOKING_ID_RE);
    expect(generateBookingId(new Date("2026-12-07T04:00:00Z"))).toMatch(/^LHA-261207-/);
  });
  it("uses the IST date (a UTC evening is already the next day in India)", () => {
    expect(generateBookingId(new Date("2026-12-07T20:00:00Z"))).toMatch(/^LHA-261208-/);
  });
  it("tracking accepts lowercase ids", () => {
    expect(trackSchema.parse({ bookingId: "lha-261207-k7m2", phone: "9876543210" }).bookingId).toBe("LHA-261207-K7M2");
  });
});
