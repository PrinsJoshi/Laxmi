import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

/**
 * Single-owner admin authentication.
 *  - credentials: ADMIN_USERNAME + ADMIN_PASSWORD_HASH (scrypt, made with `npm run admin:hash`)
 *    (ADMIN_PASSWORD plain text is accepted in development only)
 *  - session: HMAC-signed, HttpOnly, SameSite=Strict cookie that expires after 12 hours
 *  - every admin page layout, server action and route calls requireAdmin() - the proxy is only
 *    an optimistic redirect, never the sole line of defence.
 */

import {
  SESSION_COOKIE,
  SESSION_TTL_SEC,
  createSessionToken,
  safeEqual,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/session-token";

export { SESSION_COOKIE, SESSION_TTL_SEC, bookingToken, verifyBookingToken } from "@/lib/session-token";

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

/* ---------- password hashing ---------- */

/**
 * Format: scrypt.<saltBase64url>.<hashBase64url>
 * Dots (not "$") because Next.js expands "$NAME" inside .env files and would corrupt the hash.
 * The older "$" separated form is still accepted when verifying.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 });
  return `scrypt.${b64url(salt)}.${b64url(hash)}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltB64, hashB64] = stored.trim().split(/[.$]/);
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64url");
  const actual = crypto.scryptSync(password, Buffer.from(saltB64, "base64url"), expected.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(actual, expected);
}

export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD_HASH || (process.env.NODE_ENV !== "production" && process.env.ADMIN_PASSWORD));
}

export function checkCredentials(username: string, password: string): boolean {
  const expectedUser = process.env.ADMIN_USERNAME || "admin";
  const userOk = safeEqual(username.trim().toLowerCase(), expectedUser.toLowerCase());
  let passOk = false;
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (hash) {
    try {
      passOk = verifyPassword(password, hash);
    } catch {
      passOk = false;
    }
  } else if (process.env.NODE_ENV !== "production" && process.env.ADMIN_PASSWORD) {
    passOk = safeEqual(password, process.env.ADMIN_PASSWORD);
  }
  return userOk && passOk;
}

export async function setSessionCookie(username: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionToken(username), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: SESSION_TTL_SEC,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin", maxAge: 0 });
}

/** Returns the session or null. */
export async function getAdminSession(): Promise<SessionPayload | null> {
  // Session expiry compares against the current time, so this must only ever run at request time.
  await connection();
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}

/** Use at the top of every admin page / server action. Redirects to the login page when not signed in. */
export async function requireAdmin(): Promise<SessionPayload> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return session;
}

