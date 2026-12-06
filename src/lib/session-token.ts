/**
 * Pure (no Next.js imports) signing helpers shared by the admin session, the proxy and
 * the booking success-page links. Safe to import from proxy.ts.
 */
import crypto from "node:crypto";

export const SESSION_COOKIE = "lh_admin";
export const SESSION_TTL_SEC = 12 * 60 * 60;

const DEV_FALLBACK_SECRET = "dev-only-insecure-secret-change-me-0123456789";

export function appSecret(): string {
  const s = process.env.APP_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("APP_SECRET must be set to a random string of at least 32 characters in production.");
  }
  return DEV_FALLBACK_SECRET;
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const sign = (data: string) => crypto.createHmac("sha256", appSecret()).update(data).digest("base64url");

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

/* ---------- sessions ---------- */

export interface SessionPayload {
  u: string;
  exp: number; // unix seconds
  n: string;
}

export function createSessionToken(username: string, now = Date.now()): string {
  const payload: SessionPayload = { u: username, exp: Math.floor(now / 1000) + SESSION_TTL_SEC, n: crypto.randomBytes(8).toString("hex") };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token: string | undefined, now = Date.now()): SessionPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  if (!safeEqual(sig, sign(body))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < now) return null;
    return payload;
  } catch {
    return null;
  }
}

/* ---------- booking links (success page) ---------- */

/** Short unguessable token tied to a booking id, so the success page can be opened without the phone number. */
export function bookingToken(bookingId: string): string {
  return sign(`booking:${bookingId}`).slice(0, 22);
}

export function verifyBookingToken(bookingId: string, token: string): boolean {
  return safeEqual(bookingToken(bookingId), token);
}
