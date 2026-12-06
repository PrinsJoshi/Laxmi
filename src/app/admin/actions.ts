"use server";

import { headers } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { WEEKLY_HOLIDAY } from "@/config/defaults";
import { adminConfigured, checkCredentials, clearSessionCookie, requireAdmin, setSessionCookie } from "@/lib/auth";
import { rescheduleBooking, setBookingStatus } from "@/lib/booking/service";
import { notifyCustomer, retryDueNotifications, retryLogNow, sendTestNotification } from "@/lib/notifications/dispatch";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { freshDeps, invalidateBookingsCache } from "@/lib/runtime";
import { SETTINGS_TAG, saveSetting } from "@/lib/settings";
import {
  bookingIdSchema,
  bookingStatusSchema,
  fieldErrors,
  holidaysSchema,
  hoursSchema,
  rescheduleSchema,
  rulesSchema,
  servicesSchema,
  staffSchema,
  whatsappSettingsSchema,
} from "@/lib/validation";

export type ActionResult = { ok: true; message: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

const ok = (message: string): ActionResult => ({ ok: true, message });
const bad = (error: string, fields?: Record<string, string>): ActionResult => ({ ok: false, error, fieldErrors: fields });

function refresh() {
  revalidatePath("/admin", "layout");
}

/** Anything that changes public pages (services, prices, hours...) also drops the settings cache. */
function settingsChanged() {
  updateTag(SETTINGS_TAG);
  refresh();
}

function safe<A extends unknown[]>(fn: (...args: A) => Promise<ActionResult>) {
  return async (...args: A): Promise<ActionResult> => {
    try {
      return await fn(...args);
    } catch (e) {
      // redirect() / notFound() must keep propagating
      if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) throw e;
      console.error("[admin action]", e instanceof Error ? e.message : e);
      return bad("Something went wrong while saving. Nothing was changed - please try again.");
    }
  };
}

/* ------------------------------------------------------------------ auth */

export interface LoginState {
  error?: string;
  /** echoed back because React resets uncontrolled fields after a form action */
  username?: string;
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const ip = clientIp(await headers());
  const username = String(formData.get("username") ?? "").slice(0, 80);
  const password = String(formData.get("password") ?? "").slice(0, 200);

  const [byIp, byUser] = await Promise.all([rateLimit(`login:ip:${ip}`, 8, 900), rateLimit(`login:user:${username.toLowerCase()}`, 12, 900)]);
  if (!byIp.ok || !byUser.ok) {
    const wait = Math.ceil(Math.max(byIp.retryAfterSec, byUser.retryAfterSec) / 60);
    return { username, error: `Too many attempts. Please wait about ${wait} minute${wait === 1 ? "" : "s"} and try again.` };
  }
  if (!adminConfigured()) return { username, error: "Admin sign-in is not configured yet. Set ADMIN_USERNAME and ADMIN_PASSWORD_HASH (see docs/SETUP.md)." };
  if (!checkCredentials(username, password)) return { username, error: "Incorrect username or password." };

  await setSessionCookie(username);
  redirect("/admin");
}

/** Clears the session cookie. The client then does a HARD navigation so no admin page stays cached in memory. */
export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
}

/* -------------------------------------------------------------- bookings */

const CUSTOMER_EVENT = { Confirmed: "confirmed", Cancelled: "cancelled", Completed: "completed" } as const;

export const setBookingStatusAction = safe(async (bookingId: string, status: string): Promise<ActionResult> => {
  await requireAdmin();
  const id = bookingIdSchema.safeParse(bookingId);
  const next = bookingStatusSchema.safeParse(status);
  if (!id.success || !next.success) return bad("Invalid request.");

  const deps = await freshDeps();
  const res = await setBookingStatus(id.data, next.data, deps);
  invalidateBookingsCache();
  if (!res.ok) return bad(res.message);

  const event = CUSTOMER_EVENT[next.data as keyof typeof CUSTOMER_EVENT];
  if (event) after(() => notifyCustomer(res.booking, event, deps));
  refresh();
  return ok(`Booking ${next.data.toLowerCase()}.`);
});

export const rescheduleBookingAction = safe(async (input: { bookingId: string; date: string; time: string }): Promise<ActionResult> => {
  await requireAdmin();
  const parsed = rescheduleSchema.safeParse(input);
  if (!parsed.success) return bad("Choose a valid date and time.", fieldErrors(parsed.error));

  const deps = await freshDeps();
  const res = await rescheduleBooking(parsed.data.bookingId, parsed.data.date, parsed.data.time, deps);
  invalidateBookingsCache();
  if (!res.ok) return bad(res.message);

  after(() => notifyCustomer(res.booking, "rescheduled", deps));
  refresh();
  return ok("Booking rescheduled.");
});

/* -------------------------------------------------------------- settings */

export const saveServicesAction = safe(async (services: unknown): Promise<ActionResult> => {
  await requireAdmin();
  const parsed = servicesSchema.safeParse(services);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const idx = typeof first.path[0] === "number" ? first.path[0] : -1;
    const name = idx >= 0 && Array.isArray(services) ? String((services[idx] as { name?: unknown })?.name || `Service ${idx + 1}`) : "";
    const label: Record<string, string> = { name: "name", price: "price", durationMin: "duration", description: "description", includes: "included items" };
    return bad(name ? `${name} - ${label[String(first.path[1])] ?? "details"}: ${first.message}` : first.message, fieldErrors(parsed.error));
  }
  await saveSetting(
    "services",
    parsed.data.map((s, i) => ({ ...s, sort: (i + 1) * 10 }))
  );
  settingsChanged();
  return ok("Services saved. The website now shows the new prices.");
});

export const saveStaffAction = safe(async (staff: unknown): Promise<ActionResult> => {
  await requireAdmin();
  const parsed = staffSchema.safeParse(staff);
  if (!parsed.success) return bad(parsed.error.issues[0].message, fieldErrors(parsed.error));
  if (!parsed.data.some((b) => b.active)) return bad("At least one barber must be active, or nobody can be booked.");
  await saveSetting("staff", parsed.data);
  settingsChanged();
  return ok("Staff saved.");
});

export const saveHoursAction = safe(async (hours: unknown, holidays: unknown): Promise<ActionResult> => {
  await requireAdmin();
  const h = hoursSchema.safeParse(hours);
  const hol = holidaysSchema.safeParse(holidays);
  if (!h.success) return bad(h.error.issues[0].message, fieldErrors(h.error));
  if (!hol.success) return bad(hol.error.issues[0].message, fieldErrors(hol.error));

  const locked = h.data.map((d, i) => (i === WEEKLY_HOLIDAY ? { ...d, closed: true } : d)); // Tuesday is always closed
  const unique = [...new Map(hol.data.map((x) => [x.date, x])).values()].sort((a, b) => a.date.localeCompare(b.date));
  await saveSetting("hours", locked);
  await saveSetting("holidays", unique);
  settingsChanged();
  return ok("Opening hours saved.");
});

export const saveRulesAction = safe(async (rules: unknown): Promise<ActionResult> => {
  await requireAdmin();
  const parsed = rulesSchema.safeParse(rules);
  if (!parsed.success) return bad(parsed.error.issues[0].message, fieldErrors(parsed.error));
  await saveSetting("rules", parsed.data);
  settingsChanged();
  return ok("Booking rules saved.");
});

export const saveWhatsAppSettingsAction = safe(async (input: unknown): Promise<ActionResult> => {
  await requireAdmin();
  const parsed = whatsappSettingsSchema.safeParse(input);
  if (!parsed.success) return bad(parsed.error.issues[0].message, fieldErrors(parsed.error));
  const data = { ...parsed.data, ownerNumber: /^\d{10}$/.test(parsed.data.ownerNumber) ? `91${parsed.data.ownerNumber}` : parsed.data.ownerNumber };
  await saveSetting("whatsapp", data);
  settingsChanged();
  return ok("WhatsApp settings saved.");
});

/* ------------------------------------------------------- notifications */

export const sendTestMessageAction = safe(async (): Promise<ActionResult> => {
  await requireAdmin();
  const deps = await freshDeps();
  if (!deps.settings.whatsapp.ownerNumber) return bad("Save the owner WhatsApp number first.");
  const log = await sendTestNotification(deps);
  refresh();
  return log.status === "Sent" ? ok("Test message sent to the owner number. Check WhatsApp.") : bad(log.error || "The test message could not be sent.");
});

export const retryNotificationAction = safe(async (logId: string): Promise<ActionResult> => {
  await requireAdmin();
  if (typeof logId !== "string" || !/^[\w-]{4,64}$/.test(logId)) return bad("Invalid request.");
  const log = await retryLogNow(logId, await freshDeps());
  refresh();
  if (!log) return bad("That notification no longer exists.");
  return log.status === "Sent" || log.status === "Delivered" || log.status === "Read" ? ok("Notification sent.") : bad(log.error || "Still failing - see the error column.");
});

export const retryAllNotificationsAction = safe(async (): Promise<ActionResult> => {
  await requireAdmin();
  const summary = await retryDueNotifications(await freshDeps());
  refresh();
  if (summary.due === 0) return ok("Nothing is waiting to be retried.");
  return ok(`Retried ${summary.due}: ${summary.sent} sent, ${summary.failed} still failing.`);
});
