import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, json } from "@/lib/api";
import { computeSlots, resolveServices } from "@/lib/booking/engine";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { cachedBookings } from "@/lib/runtime";
import { getSettings } from "@/lib/settings";
import { nowIST } from "@/lib/time";
import { dateSchema } from "@/lib/validation";

const query = z.object({
  date: dateSchema,
  services: z.string().min(1).max(600),
});

/** GET /api/availability?date=2026-12-09&services=classic-haircut,beard-trimming */
export async function GET(request: NextRequest) {
  const rl = await rateLimit(`avail:${clientIp(request.headers)}`, 90, 60);
  if (!rl.ok) return apiError(429, "RATE_LIMITED", "Too many requests. Please wait a moment.", {}, { "Retry-After": String(rl.retryAfterSec) });

  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError(400, "VALIDATION", "Pick a valid date and at least one service.");

  const ids = [...new Set(parsed.data.services.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 10);
  const settings = await getSettings();
  const resolved = resolveServices(ids, settings);
  if ("missing" in resolved) return apiError(400, "UNKNOWN_SERVICE", "One of the selected services is not available.");

  let bookings;
  try {
    bookings = await cachedBookings();
  } catch (e) {
    console.error("[availability] storage error:", e instanceof Error ? e.message : e);
    return apiError(503, "UNAVAILABLE", "Availability is temporarily unavailable. Please try again in a minute or call us.");
  }

  const { day, slots } = computeSlots({
    date: parsed.data.date,
    durationMin: resolved.durationMin,
    settings,
    bookings,
    now: nowIST(),
  });

  return json({
    ok: true,
    date: parsed.data.date,
    open: day.open,
    reason: day.open ? undefined : day.reason,
    message: day.open ? undefined : day.message,
    durationMin: resolved.durationMin,
    totalAmount: resolved.totalAmount,
    slots,
  });
}
