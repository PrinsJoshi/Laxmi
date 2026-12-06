import type { NextRequest } from "next/server";
import { apiError, json } from "@/lib/api";
import { safeEqual } from "@/lib/session-token";
import { retryDueNotifications } from "@/lib/notifications/dispatch";
import { freshDeps } from "@/lib/runtime";

/**
 * Retries failed WhatsApp notifications. Vercel Cron calls this with
 * `Authorization: Bearer $CRON_SECRET`. Without CRON_SECRET the endpoint is disabled.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) return apiError(401, "UNAUTHORIZED", "Unauthorized");
  try {
    const summary = await retryDueNotifications(await freshDeps(), 50);
    return json({ ok: true, ...summary });
  } catch (e) {
    console.error("[cron] retry failed:", e);
    return apiError(500, "ERROR", "Retry sweep failed");
  }
}
