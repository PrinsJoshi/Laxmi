/**
 * Date/time helpers. The salon lives in India (Asia/Kolkata, UTC+05:30, no DST), and every
 * booking date/time is a *salon-local* wall-clock value, regardless of where the server
 * (UTC on Vercel) or the customer's phone is. We therefore do all arithmetic on plain
 * "YYYY-MM-DD" and "HH:mm" strings and a fixed +330 minute offset - no Intl timezone lookups.
 */

export const TIMEZONE = "Asia/Kolkata";
const IST_OFFSET_MIN = 330;

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const pad = (n: number) => String(n).padStart(2, "0");

export interface IstNow {
  /** "YYYY-MM-DD" in IST */
  date: string;
  /** minutes since midnight in IST */
  minutes: number;
  /** ISO string with explicit +05:30 offset, e.g. 2026-12-05T16:50:12+05:30 */
  iso: string;
}

export function nowIST(now: Date = new Date()): IstNow {
  const ist = new Date(now.getTime() + IST_OFFSET_MIN * 60_000);
  const date = `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}`;
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const iso = `${date}T${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}:${pad(ist.getUTCSeconds())}+05:30`;
  return { date, minutes, iso };
}

/** True only for real calendar dates ("2026-02-30" -> false). */
export function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** 0 = Sunday ... 6 = Saturday */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function diffDays(from: string, to: string): number {
  const f = from.split("-").map(Number);
  const t = to.split("-").map(Number);
  return Math.round((Date.UTC(t[0], t[1] - 1, t[2]) - Date.UTC(f[0], f[1] - 1, f[2])) / 86_400_000);
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function fromMinutes(total: number): string {
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

export const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** "2:30 PM" */
export function formatTime12(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

/** "Sat, 6 Dec 2026" (deterministic, no Intl so server and client always agree) */
export function formatDateLong(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${WEEKDAYS_SHORT[weekdayOf(date)]}, ${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

/** "6 Dec" */
export function formatDateShort(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
}

export function monthShort(date: string): string {
  return MONTHS_SHORT[Number(date.split("-")[1]) - 1];
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}
