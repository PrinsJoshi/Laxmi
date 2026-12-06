import { after, type NextRequest } from "next/server";
import { apiError, json, readJson } from "@/lib/api";
import { bookingToken } from "@/lib/session-token";
import { createBooking, toPublicBooking } from "@/lib/booking/service";
import { notifyNewBooking, retryDueNotifications } from "@/lib/notifications/dispatch";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { freshDeps, invalidateBookingsCache } from "@/lib/runtime";
import { createBookingSchema, fieldErrors, normalizeIndianPhone } from "@/lib/validation";

/**
 * POST /api/bookings - create a booking.
 * Order of operations (see lib/booking/service.ts): validate -> rate limit -> idempotency ->
 * server-side availability -> SAVE -> (after the response) WhatsApp notification.
 */
export async function POST(request: NextRequest) {
  const ip = clientIp(request.headers);
  const rl = await rateLimit(`book:${ip}`, 8, 600);
  if (!rl.ok) {
    return apiError(429, "RATE_LIMITED", "Too many booking attempts. Please wait a few minutes or call us.", {}, { "Retry-After": String(rl.retryAfterSec) });
  }

  const raw = (await readJson(request)) as Record<string, unknown> | undefined;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return apiError(400, "VALIDATION", "Invalid request.");

  // honeypot: humans never fill this hidden field
  if (typeof raw.website === "string" && raw.website.length > 0) {
    return apiError(400, "VALIDATION", "Please refresh the page and try again.");
  }

  const candidate = {
    ...raw,
    phone: typeof raw.phone === "string" ? (normalizeIndianPhone(raw.phone) ?? raw.phone.trim()) : raw.phone,
    notes: typeof raw.notes === "string" ? raw.notes : "",
    consent: raw.consent === true,
  };
  const parsed = createBookingSchema.safeParse(candidate);
  if (!parsed.success) {
    return apiError(400, "VALIDATION", "Please check the highlighted fields.", { fieldErrors: fieldErrors(parsed.error) });
  }
  const input = parsed.data;

  const phoneLimit = await rateLimit(`book-phone:${input.phone}`, 5, 600);
  if (!phoneLimit.ok) {
    return apiError(429, "RATE_LIMITED", "Too many attempts for this number. Please wait a few minutes.", {}, { "Retry-After": String(phoneLimit.retryAfterSec) });
  }

  let deps;
  try {
    deps = await freshDeps();
  } catch (e) {
    console.error("[bookings] storage unavailable:", e instanceof Error ? e.message : e);
    return apiError(503, "UNAVAILABLE", "Booking is temporarily unavailable. Please call us on +91 77377 57026.");
  }

  let result;
  try {
    result = await createBooking(input, deps);
  } catch (e) {
    console.error("[bookings] create failed:", e instanceof Error ? e.message : e);
    return apiError(503, "UNAVAILABLE", "We could not save your booking. Please try again, or call us on +91 77377 57026.");
  }

  if (!result.ok) {
    return apiError(result.status, result.code, result.message);
  }

  const { booking, replay } = result;
  invalidateBookingsCache();

  if (!replay) {
    // The booking is already saved. Notifications run after the response and can never affect it.
    after(async () => {
      await notifyNewBooking(booking, deps);
      await retryDueNotifications(deps, 10).catch((e) => console.error("[bookings] retry sweep failed:", e));
    });
  }

  return json(
    {
      ok: true,
      replay,
      booking: toPublicBooking(booking),
      token: bookingToken(booking.bookingId),
    },
    replay ? 200 : 201
  );
}
