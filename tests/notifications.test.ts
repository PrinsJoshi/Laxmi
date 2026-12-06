import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBooking } from "@/lib/booking/service";
import {
  MAX_ATTEMPTS,
  applyDeliveryStatus,
  notifyCustomer,
  notifyNewBooking,
  retryDueNotifications,
  retryLogNow,
  type NotifyDeps,
} from "@/lib/notifications/dispatch";
import { sanitizeParam } from "@/lib/notifications/whatsapp";
import type { BookingRecord } from "@/lib/types";
import { NOW, clock, input, newStore, settings } from "./helpers";

type FetchCall = { url: string; body: Record<string, unknown>; headers: Record<string, string> };
let calls: FetchCall[] = [];

function mockFetch(handler: (n: number) => Response | Promise<Response> | Error) {
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)), headers: init.headers as Record<string, string> });
      const r = handler(calls.length);
      if (r instanceof Error) throw r;
      return r;
    })
  );
}
const ok = (id = "wamid.TEST123") => new Response(JSON.stringify({ messaging_product: "whatsapp", contacts: [{ wa_id: "917737757026" }], messages: [{ id }] }), { status: 200 });
const apiError = (status: number, code: number, message = "boom") => new Response(JSON.stringify({ error: { message, code } }), { status });

async function setup(over: { consent?: boolean; customerOn?: boolean } = {}) {
  const store = newStore();
  const s = settings();
  s.whatsapp.customerNotifications = over.customerOn ?? false;
  const created = await createBooking(input({ consent: over.consent ?? false }), { store, settings: s, now: clock });
  if (!created.ok) throw new Error("setup failed");
  let current = NOW;
  const deps: NotifyDeps & { advance: (min: number) => void } = {
    store,
    settings: s,
    now: () => current,
    sleep: async () => undefined,
    advance: (min) => {
      current = new Date(current.getTime() + min * 60_000);
    },
  };
  deps.now = () => current;
  return { store, deps, booking: created.booking };
}

const booking = async (store: ReturnType<typeof newStore>, id: string): Promise<BookingRecord> =>
  (await store.listBookings()).find((b) => b.bookingId === id) as BookingRecord;

beforeEach(() => {
  process.env.WHATSAPP_ACCESS_TOKEN = "SECRET_TOKEN_VALUE";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "1234567890";
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;
});

describe("owner alert - success", () => {
  it("sends the approved template with every booking detail and records the message id", async () => {
    mockFetch(() => ok("wamid.OWNER1"));
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://wa.test/v23.0/1234567890/messages");
    expect(calls[0].headers.Authorization).toBe("Bearer SECRET_TOKEN_VALUE"); // sent server-side only
    const body = calls[0].body as { to: string; type: string; template: { name: string; language: { code: string }; components: { parameters: { text: string }[] }[] } };
    expect(body.to).toBe("917737757026");
    expect(body.type).toBe("template");
    expect(body.template.name).toBe("new_booking_alert");
    const texts = body.template.components[0].parameters.map((p) => p.text);
    expect(texts).toEqual([b.bookingId, "Rahul Sharma", "9876543210", "Classic Haircut", "120", "Wed, 9 Dec 2026", "10:00 AM", b.barberName]);

    const [log] = await store.listLogs();
    expect(log).toMatchObject({ status: "Sent", attempts: 1, messageId: "wamid.OWNER1", kind: "owner_new_booking", error: "" });
    expect(log.to).toBe("91••••••7026"); // masked in logs
    expect((await booking(store, b.bookingId)).whatsappStatus).toBe("Sent");
  });
});

describe("owner alert - failure scenarios (booking must never be lost)", () => {
  it("WhatsApp API down (500): booking survives, log says Failed + retryable, then retry succeeds", async () => {
    mockFetch(() => apiError(500, 2, "Service temporarily unavailable"));
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);

    expect(calls).toHaveLength(2); // 2 inline attempts
    const [log] = await store.listLogs();
    expect(log).toMatchObject({ status: "Failed", attempts: 2, retryable: true });
    expect(log.nextRetryAt).not.toBe("");
    expect(log.error).toContain("Service temporarily unavailable");
    const saved = await booking(store, b.bookingId);
    expect(saved).toBeTruthy(); // booking is intact
    expect(saved.whatsappStatus).toBe("Failed");

    // nothing is due yet...
    expect((await retryDueNotifications(deps)).due).toBe(0);
    // ...30 minutes later the API is back
    mockFetch(() => ok("wamid.LATER"));
    deps.advance(30);
    const summary = await retryDueNotifications(deps);
    expect(summary).toMatchObject({ due: 1, sent: 1, failed: 0 });
    expect((await store.listLogs())[0]).toMatchObject({ status: "Sent", attempts: 3, messageId: "wamid.LATER", retryable: false });
    expect((await booking(store, b.bookingId)).whatsappStatus).toBe("Sent");
  });

  it("network error / timeout is retryable", async () => {
    mockFetch(() => new Error("fetch failed"));
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);
    expect((await store.listLogs())[0]).toMatchObject({ status: "Failed", retryable: true });
    expect((await store.listLogs())[0].error).toContain("Network error");
  });

  it("200 OK without a message id is NOT treated as success", async () => {
    mockFetch(() => new Response(JSON.stringify({ messaging_product: "whatsapp" }), { status: 200 }));
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);
    expect((await store.listLogs())[0]).toMatchObject({ status: "Failed", retryable: true });
  });

  it("permanent errors (expired token) are not retried", async () => {
    mockFetch(() => apiError(401, 190, "Error validating access token: Session has expired"));
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);
    expect(calls).toHaveLength(1); // no inline retry
    expect((await store.listLogs())[0]).toMatchObject({ status: "Failed", retryable: false, attempts: 1 });
    deps.advance(1000);
    expect((await retryDueNotifications(deps)).due).toBe(0);
  });

  it("template not approved (132001) is permanent", async () => {
    mockFetch(() => apiError(400, 132001, "Template name does not exist in the translation"));
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);
    expect((await store.listLogs())[0]).toMatchObject({ status: "Failed", retryable: false });
  });

  it("rate limit (429 / 130429) is retryable", async () => {
    mockFetch(() => apiError(429, 130429, "Rate limit hit"));
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);
    expect((await store.listLogs())[0]).toMatchObject({ status: "Failed", retryable: true });
  });

  it("gives up after the maximum number of attempts", async () => {
    mockFetch(() => apiError(500, 2));
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);
    for (let i = 0; i < 10; i++) {
      deps.advance(200);
      await retryDueNotifications(deps);
    }
    const log = (await store.listLogs())[0];
    expect(log.attempts).toBe(MAX_ATTEMPTS);
    expect(log.retryable).toBe(false);
    expect(log.status).toBe("Failed");
  });

  it("not configured -> Skipped (never throws, never retries)", async () => {
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    mockFetch(() => ok());
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);
    expect(calls).toHaveLength(0);
    expect((await store.listLogs())[0]).toMatchObject({ status: "Skipped" });
    expect((await booking(store, b.bookingId)).whatsappStatus).toBe("Skipped");
  });

  it("switched off in admin -> Skipped", async () => {
    mockFetch(() => ok());
    const { store, deps, booking: b } = await setup();
    deps.settings.whatsapp.ownerNotifications = false;
    await notifyNewBooking(b, deps);
    expect(calls).toHaveLength(0);
    expect((await store.listLogs())[0]).toMatchObject({ status: "Skipped" });
  });

  it("admin can force a retry of a permanently failed log after fixing the cause", async () => {
    mockFetch(() => apiError(400, 132001));
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);
    const [log] = await store.listLogs();
    mockFetch(() => ok("wamid.FIXED"));
    const updated = await retryLogNow(log.id, deps);
    expect(updated).toMatchObject({ status: "Sent", messageId: "wamid.FIXED" });
  });
});

describe("customer messages & consent", () => {
  it("no consent -> customer is never messaged", async () => {
    mockFetch(() => ok());
    const { deps, booking: b } = await setup({ customerOn: true, consent: false });
    await notifyNewBooking(b, deps);
    expect(calls).toHaveLength(1); // owner only
    await notifyCustomer(b, "confirmed", deps);
    expect(calls).toHaveLength(1);
  });

  it("consent given but feature off -> never messaged", async () => {
    mockFetch(() => ok());
    const { deps, booking: b } = await setup({ customerOn: false, consent: true });
    await notifyNewBooking(b, deps);
    expect(calls).toHaveLength(1);
  });

  it("consent + feature on -> owner alert AND customer receipt", async () => {
    mockFetch((n) => ok(`wamid.${n}`));
    const { store, deps, booking: b } = await setup({ customerOn: true, consent: true });
    await notifyNewBooking(b, deps);
    expect(calls).toHaveLength(2);
    expect(calls[1].body.to).toBe("919876543210");
    const tpl = calls[1].body.template as { name: string; components: { parameters: { text: string }[] }[] };
    expect(tpl.name).toBe("booking_update_customer");
    expect(tpl.components[0].parameters[2].text).toContain("received");
    const saved = await booking(store, b.bookingId);
    expect(saved.customerMsgStatus).toBe("Sent");
  });
});

describe("delivery webhooks", () => {
  it("upgrades Sent -> Delivered -> Read, never goes backwards, and flags failures", async () => {
    mockFetch(() => ok("wamid.W1"));
    const { store, deps, booking: b } = await setup();
    await notifyNewBooking(b, deps);
    expect(await applyDeliveryStatus(store, "wamid.W1", "delivered")).toBe(true);
    expect((await store.listLogs())[0].status).toBe("Delivered");
    await applyDeliveryStatus(store, "wamid.W1", "sent"); // late/out-of-order event
    expect((await store.listLogs())[0].status).toBe("Delivered");
    await applyDeliveryStatus(store, "wamid.W1", "read");
    expect((await booking(store, b.bookingId)).whatsappStatus).toBe("Read");
    await applyDeliveryStatus(store, "wamid.W1", "failed", "Undeliverable");
    expect((await store.listLogs())[0]).toMatchObject({ status: "Failed", error: "Undeliverable" });
    expect(await applyDeliveryStatus(store, "wamid.UNKNOWN", "read")).toBe(false);
  });
});

describe("template parameter hygiene", () => {
  it("removes newlines/tabs/long space runs and never sends empty values", () => {
    expect(sanitizeParam("line1\nline2\t\tx    y")).toBe("line1 line2 x y");
    expect(sanitizeParam("   ")).toBe("-");
    expect(sanitizeParam("x".repeat(500)).length).toBe(250);
    expect(sanitizeParam(120)).toBe("120");
  });
});
