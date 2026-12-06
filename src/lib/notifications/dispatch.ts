import "server-only";
import { formatDateLong, formatTime12, nowIST } from "@/lib/time";
import { maskNumber, sendTemplate, sendText, whatsappConfigured, type SendResult } from "@/lib/notifications/whatsapp";
import type { BookingRecord, NotificationKind, NotificationLog, NotifyStatus, SalonSettings, Store } from "@/lib/types";

/**
 * Notification pipeline. Golden rule: a booking is ALWAYS saved first; nothing in here can fail
 * or delay it. Sending happens after the response (see `after()` in the route), is verified
 * against Meta's response, logged to the "Notifications" sheet and retried with back-off.
 *
 *  inline attempts : 2 (right after the booking is created)
 *  later retries   : swept by the cron route, by the next booking, or by the admin "Retry" button
 *  back-off        : 2, 10, 30, 120 minutes after attempt 1..4, max 5 attempts in total
 */

export interface NotifyDeps {
  store: Store;
  settings: SalonSettings;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
}

export const MAX_ATTEMPTS = 5;
const INLINE_ATTEMPTS = 2;
const BACKOFF_MIN = [2, 10, 30, 120];

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const newLogId = () => `log_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function addMinutes(iso: string, minutes: number): string {
  // iso carries +05:30; do the maths in UTC then re-format through nowIST
  return nowIST(new Date(new Date(iso).getTime() + minutes * 60_000)).iso;
}

/* ---------- message content ---------- */

export function ownerTemplateParams(b: BookingRecord): string[] {
  return [
    b.bookingId,
    b.customerName,
    b.phone,
    b.servicesText,
    String(b.totalAmount),
    formatDateLong(b.date),
    formatTime12(b.time),
    b.barberName,
  ];
}

export function ownerText(b: BookingRecord): string {
  return [
    `New booking ${b.bookingId}`,
    `Customer: ${b.customerName} (${b.phone})`,
    `Services: ${b.servicesText}`,
    `Total: ₹${b.totalAmount} (pay at salon)`,
    `When: ${formatDateLong(b.date)} at ${formatTime12(b.time)}`,
    `Barber: ${b.barberName}`,
    b.notes ? `Notes: ${b.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

const EVENT_WORDS: Record<string, string> = {
  received: "received and awaiting confirmation",
  confirmed: "confirmed",
  cancelled: "cancelled",
  rescheduled: "rescheduled",
  completed: "completed - thank you for visiting",
};

export function customerTemplateParams(b: BookingRecord, event: string): string[] {
  return [
    b.customerName.split(/\s+/)[0] || b.customerName,
    b.bookingId,
    EVENT_WORDS[event] ?? event,
    formatDateLong(b.date),
    formatTime12(b.time),
    String(b.totalAmount),
  ];
}

export function customerText(b: BookingRecord, event: string): string {
  return `Hi ${b.customerName.split(/\s+/)[0]}, your Laxmi Hair Art Salon booking ${b.bookingId} is ${EVENT_WORDS[event] ?? event}. Appointment: ${formatDateLong(b.date)} at ${formatTime12(b.time)}. Total: ₹${b.totalAmount} (pay at salon).`;
}

/* ---------- sending one attempt ---------- */

async function transmit(log: NotificationLog, booking: BookingRecord, settings: SalonSettings): Promise<SendResult> {
  const wa = settings.whatsapp;
  const toOwner = log.kind === "owner_new_booking" || log.kind === "test";
  const to = toOwner ? wa.ownerNumber : `91${booking.phone}`;
  if (!to) return { ok: false, retryable: false, code: "NO_RECIPIENT", error: "Owner WhatsApp number is not set" };
  if (!whatsappConfigured()) return { ok: false, retryable: false, code: "NOT_CONFIGURED", error: "WhatsApp credentials are not configured" };

  if (wa.mode === "text") {
    return sendText({ to, body: toOwner ? ownerText(booking) : customerText(booking, log.event) });
  }
  return toOwner
    ? sendTemplate({ to, template: wa.ownerTemplate, language: wa.templateLanguage, params: ownerTemplateParams(booking) })
    : sendTemplate({ to, template: wa.customerTemplate, language: wa.templateLanguage, params: customerTemplateParams(booking, log.event) });
}

function bookingField(kind: NotificationKind): "whatsappStatus" | "customerMsgStatus" | null {
  if (kind === "owner_new_booking") return "whatsappStatus";
  if (kind === "customer_update") return "customerMsgStatus";
  return null;
}

/** Meta's numeric error codes are useful to keep ("(#132001) Template name does not exist"); our own code words are not. */
function describeFailure(r: SendResult): string {
  const code = r.code !== undefined && /^\d+$/.test(String(r.code)) ? `(#${r.code}) ` : "";
  return `${code}${r.error ?? "Unknown error"}`.slice(0, 300);
}

async function attempt(log: NotificationLog, booking: BookingRecord, deps: NotifyDeps): Promise<NotificationLog> {
  const clock = deps.now ?? (() => new Date());
  const result = await transmit(log, booking, deps.settings);
  const attempts = log.attempts + 1;
  const stamp = nowIST(clock()).iso;

  let patch: Partial<NotificationLog>;
  if (result.ok) {
    patch = { status: "Sent", attempts, lastAttemptAt: stamp, messageId: result.messageId ?? "", error: "", retryable: false, nextRetryAt: "" };
  } else {
    const canRetry = Boolean(result.retryable) && attempts < MAX_ATTEMPTS;
    patch = {
      status: "Failed",
      attempts,
      lastAttemptAt: stamp,
      error: describeFailure(result),
      retryable: canRetry,
      nextRetryAt: canRetry ? addMinutes(stamp, BACKOFF_MIN[Math.min(attempts - 1, BACKOFF_MIN.length - 1)]) : "",
    };
  }
  const updated = (await deps.store.updateLog(log.id, patch)) ?? { ...log, ...patch };

  const field = bookingField(log.kind);
  if (field) {
    const status: NotifyStatus = updated.status === "Sent" ? "Sent" : "Failed";
    await deps.store.updateBooking(booking.bookingId, { [field]: status }).catch(() => undefined);
  }
  return updated;
}

/** attempt now, retrying immediately (short pause) while the failure looks temporary */
async function deliver(log: NotificationLog, booking: BookingRecord, deps: NotifyDeps): Promise<NotificationLog> {
  const sleep = deps.sleep ?? defaultSleep;
  let current = log;
  for (let i = 0; i < INLINE_ATTEMPTS; i++) {
    current = await attempt(current, booking, deps);
    if (current.status === "Sent" || !current.retryable) break;
    if (i < INLINE_ATTEMPTS - 1) await sleep(1500);
  }
  return current;
}

async function createLog(kind: NotificationKind, event: string, booking: BookingRecord, to: string, deps: NotifyDeps): Promise<NotificationLog> {
  const clock = deps.now ?? (() => new Date());
  const log: NotificationLog = {
    id: newLogId(),
    createdAt: nowIST(clock()).iso,
    bookingId: booking.bookingId,
    kind,
    event,
    to: maskNumber(to),
    status: "Pending",
    attempts: 0,
    lastAttemptAt: "",
    nextRetryAt: "",
    messageId: "",
    error: "",
    retryable: false,
  };
  await deps.store.appendLog(log);
  return log;
}

async function skip(kind: NotificationKind, event: string, booking: BookingRecord, to: string, reason: string, deps: NotifyDeps) {
  const log = await createLog(kind, event, booking, to, deps);
  await deps.store.updateLog(log.id, { status: "Skipped", error: reason });
  const field = bookingField(kind);
  if (field) await deps.store.updateBooking(booking.bookingId, { [field]: "Skipped" }).catch(() => undefined);
}

/* ---------- public API ---------- */

/** Called after a NEW booking has been saved. Never throws. */
export async function notifyNewBooking(booking: BookingRecord, deps: NotifyDeps): Promise<void> {
  try {
    const wa = deps.settings.whatsapp;
    if (!wa.ownerNotifications) {
      await skip("owner_new_booking", "new", booking, wa.ownerNumber, "Owner notifications are switched off", deps);
    } else if (!wa.ownerNumber) {
      await skip("owner_new_booking", "new", booking, "", "Owner WhatsApp number is not set", deps);
    } else if (!whatsappConfigured()) {
      await skip("owner_new_booking", "new", booking, wa.ownerNumber, "WhatsApp credentials are not configured", deps);
    } else {
      const log = await createLog("owner_new_booking", "new", booking, wa.ownerNumber, deps);
      await deliver(log, booking, deps);
    }
    if (booking.customerConsent && wa.customerNotifications) {
      await notifyCustomer(booking, "received", deps);
    }
  } catch (e) {
    console.error("[notify] new booking notification crashed:", e);
  }
}

/** Customer WhatsApp update. Only sends when the customer gave consent AND the feature is enabled. */
export async function notifyCustomer(booking: BookingRecord, event: string, deps: NotifyDeps): Promise<void> {
  try {
    if (!booking.customerConsent || !deps.settings.whatsapp.customerNotifications) return;
    const to = `91${booking.phone}`;
    if (!whatsappConfigured()) {
      await skip("customer_update", event, booking, to, "WhatsApp credentials are not configured", deps);
      return;
    }
    const log = await createLog("customer_update", event, booking, to, deps);
    await deliver(log, booking, deps);
  } catch (e) {
    console.error("[notify] customer notification crashed:", e);
  }
}

export interface RetrySummary {
  due: number;
  sent: number;
  failed: number;
}

/**
 * Retries every failed/stuck notification that is due. Safe to call from anywhere, any time.
 */
export async function retryDueNotifications(deps: NotifyDeps, limit = 25): Promise<RetrySummary> {
  const clock = deps.now ?? (() => new Date());
  const nowMs = clock().getTime();
  const [logs, bookings] = await Promise.all([deps.store.listLogs(300), deps.store.listBookings()]);
  const byId = new Map(bookings.map((b) => [b.bookingId, b]));

  const due = logs.filter((l) => {
    if (l.kind === "test") return false;
    if (l.attempts >= MAX_ATTEMPTS) return false;
    if (l.status === "Failed" && l.retryable) return !l.nextRetryAt || new Date(l.nextRetryAt).getTime() <= nowMs;
    // "Pending" for more than 3 minutes = the function that created it died mid-way
    if (l.status === "Pending") return nowMs - new Date(l.createdAt).getTime() > 3 * 60_000;
    return false;
  });

  const summary: RetrySummary = { due: due.length, sent: 0, failed: 0 };
  for (const log of due.slice(0, limit)) {
    const booking = byId.get(log.bookingId);
    if (!booking) continue;
    const result = await attempt(log, booking, deps);
    if (result.status === "Sent") summary.sent++;
    else summary.failed++;
  }
  return summary;
}

/** Admin pressed "Retry" on a specific log row (also resets a permanent failure, e.g. after fixing the template). */
export async function retryLogNow(logId: string, deps: NotifyDeps): Promise<NotificationLog | null> {
  const logs = await deps.store.listLogs(500);
  const log = logs.find((l) => l.id === logId);
  if (!log) return null;
  const booking = (await deps.store.listBookings()).find((b) => b.bookingId === log.bookingId);
  if (!booking && log.kind !== "test") return null;
  return attempt({ ...log, attempts: Math.min(log.attempts, MAX_ATTEMPTS - 1) }, booking as BookingRecord, deps);
}

/** Sends a clearly-marked test message to the owner number using the live template. */
export async function sendTestNotification(deps: NotifyDeps): Promise<NotificationLog> {
  const clock = deps.now ?? (() => new Date());
  const now = nowIST(clock());
  const fake: BookingRecord = {
    seq: 0,
    bookingId: "TEST-000000-0000",
    customerName: "Test Customer",
    phone: "9999999999",
    servicesText: "Test message from admin panel",
    serviceIds: [],
    totalAmount: 0,
    date: now.date,
    time: "10:00",
    endTime: "10:30",
    durationMin: 30,
    barberId: "test",
    barberName: "Test",
    status: "Pending",
    whatsappStatus: "Pending",
    customerMsgStatus: "Skipped",
    createdAt: now.iso,
    updatedAt: now.iso,
    notes: "",
    idempotencyKey: "test",
    customerConsent: false,
  };
  const log = await createLog("test", "test", fake, deps.settings.whatsapp.ownerNumber, deps);
  return attempt(log, fake, deps);
}

/** Webhook: Meta reports delivery progress for a message id. */
export async function applyDeliveryStatus(
  store: Store,
  messageId: string,
  status: "sent" | "delivered" | "read" | "failed",
  errorText?: string
): Promise<boolean> {
  const logs = await store.listLogs(500);
  const log = logs.find((l) => l.messageId === messageId);
  if (!log) return false;
  const rank: Record<string, number> = { Pending: 0, Failed: 1, Sent: 2, Delivered: 3, Read: 4 };
  const next: NotifyStatus = status === "failed" ? "Failed" : status === "sent" ? "Sent" : status === "delivered" ? "Delivered" : "Read";
  // never move backwards (webhooks can arrive out of order), except an explicit failure
  if (status !== "failed" && (rank[next] ?? 0) <= (rank[log.status] ?? 0)) return true;
  await store.updateLog(log.id, { status: next, error: status === "failed" ? (errorText ?? "Delivery failed").slice(0, 300) : log.error });
  const field = bookingField(log.kind);
  if (field) await store.updateBooking(log.bookingId, { [field]: next }).catch(() => undefined);
  return true;
}
