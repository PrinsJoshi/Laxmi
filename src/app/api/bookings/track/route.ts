import type { NextRequest } from "next/server";
import { apiError, json, readJson } from "@/lib/api";
import { findBookingForCustomer, toPublicBooking } from "@/lib/booking/service";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { getStore } from "@/lib/storage";
import { fieldErrors, normalizeIndianPhone, trackSchema } from "@/lib/validation";

/** POST /api/bookings/track  { bookingId, phone } - both must match, so ids cannot be enumerated. */
export async function POST(request: NextRequest) {
  const rl = await rateLimit(`track:${clientIp(request.headers)}`, 10, 600);
  if (!rl.ok) return apiError(429, "RATE_LIMITED", "Too many attempts. Please wait a few minutes.", {}, { "Retry-After": String(rl.retryAfterSec) });

  const raw = (await readJson(request, 1024)) as Record<string, unknown> | undefined;
  if (!raw || typeof raw !== "object") return apiError(400, "VALIDATION", "Invalid request.");
  const parsed = trackSchema.safeParse({
    bookingId: raw.bookingId,
    phone: typeof raw.phone === "string" ? (normalizeIndianPhone(raw.phone) ?? raw.phone) : raw.phone,
  });
  if (!parsed.success) return apiError(400, "VALIDATION", "Please check your booking ID and mobile number.", { fieldErrors: fieldErrors(parsed.error) });

  try {
    const booking = await findBookingForCustomer(parsed.data.bookingId, parsed.data.phone, getStore());
    if (!booking) return apiError(404, "NOT_FOUND", "We could not find a booking with these details. Check the booking ID and the mobile number you used.");
    return json({ ok: true, booking: toPublicBooking(booking) });
  } catch (e) {
    console.error("[track] storage error:", e instanceof Error ? e.message : e);
    return apiError(503, "UNAVAILABLE", "Tracking is temporarily unavailable. Please try again shortly.");
  }
}
