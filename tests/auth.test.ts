import { describe, expect, it } from "vitest";
import { checkCredentials, hashPassword, verifyPassword } from "@/lib/auth";
import { bookingToken, createSessionToken, verifyBookingToken, verifySessionToken } from "@/lib/session-token";

describe("passwords", () => {
  it("hashes and verifies", () => {
    const h = hashPassword("correct horse battery");
    expect(h.startsWith("scrypt.")).toBe(true);
    expect(verifyPassword("correct horse battery", h)).toBe(true);
    expect(verifyPassword("wrong", h)).toBe(false);
    expect(verifyPassword("x", "garbage")).toBe(false);
  });
  it("still accepts the older $-separated hash format", () => {
    const legacy = hashPassword("old-pass").replace(/\./g, "$");
    expect(legacy.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("old-pass", legacy)).toBe(true);
  });
  it("checkCredentials uses the env hash and a case-insensitive username", () => {
    process.env.ADMIN_USERNAME = "owner";
    process.env.ADMIN_PASSWORD_HASH = hashPassword("s3cret-pass");
    expect(checkCredentials("Owner", "s3cret-pass")).toBe(true);
    expect(checkCredentials("owner", "nope")).toBe(false);
    expect(checkCredentials("someone", "s3cret-pass")).toBe(false);
  });
});

describe("session tokens", () => {
  it("round-trips, expires and detects tampering", () => {
    const t = createSessionToken("owner", 1_000_000);
    expect(verifySessionToken(t, 1_000_000 + 1000)?.u).toBe("owner");
    expect(verifySessionToken(t, 1_000_000 + 13 * 3600 * 1000)).toBeNull(); // >12h
    const [body, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ u: "owner", exp: 9_999_999_999, n: "x" })).toString("base64url");
    expect(verifySessionToken(`${forged}.${sig}`)).toBeNull();
    expect(verifySessionToken(`${body}.AAAA`)).toBeNull();
    expect(verifySessionToken(undefined)).toBeNull();
    expect(verifySessionToken("not-a-token")).toBeNull();
  });
});

describe("booking links", () => {
  it("token is bound to the booking id", () => {
    const t = bookingToken("LHA-261207-K7M2");
    expect(verifyBookingToken("LHA-261207-K7M2", t)).toBe(true);
    expect(verifyBookingToken("LHA-261207-K7M3", t)).toBe(false);
    expect(verifyBookingToken("LHA-261207-K7M2", "x".repeat(22))).toBe(false);
  });
});
