import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { apiError, json } from "@/lib/api";
import { applyDeliveryStatus } from "@/lib/notifications/dispatch";
import { safeEqual } from "@/lib/session-token";
import { getStore } from "@/lib/storage";

/** Meta webhook verification handshake (GET). */
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const expected = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (expected && p.get("hub.mode") === "subscribe" && safeEqual(p.get("hub.verify_token") ?? "", expected)) {
    return new Response(p.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return apiError(403, "FORBIDDEN", "Forbidden");
}

interface StatusEvent {
  id?: string;
  status?: string;
  errors?: { title?: string; message?: string; code?: number }[];
}
interface WebhookBody {
  entry?: { changes?: { value?: { statuses?: StatusEvent[] } }[] }[];
}

/** Delivery receipts (sent / delivered / read / failed). Signature is verified with the app secret. */
export async function POST(request: NextRequest) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return apiError(401, "UNAUTHORIZED", "Webhook is not configured");

  const raw = await request.text();
  const given = (request.headers.get("x-hub-signature-256") ?? "").replace(/^sha256=/, "");
  const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
  if (!given || !safeEqual(given, expected)) return apiError(401, "UNAUTHORIZED", "Bad signature");

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return apiError(400, "VALIDATION", "Invalid JSON");
  }

  const store = getStore();
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const s of change.value?.statuses ?? []) {
        if (!s.id || !s.status) continue;
        if (s.status === "sent" || s.status === "delivered" || s.status === "read" || s.status === "failed") {
          const err = s.errors?.[0];
          await applyDeliveryStatus(store, s.id, s.status, err ? `${err.code ?? ""} ${err.title ?? err.message ?? ""}`.trim() : undefined);
        }
      }
    }
  }
  return json({ ok: true });
}
