import "server-only";
import crypto from "node:crypto";
import type {
  BookingRecord,
  BookingStatus,
  NewBookingRecord,
  NotificationKind,
  NotificationLog,
  NotifyStatus,
  Store,
} from "@/lib/types";

/**
 * Google Sheets as a lightweight database, talking to the Sheets REST API directly with a
 * service-account JWT (no heavy `googleapis` dependency, works on Vercel serverless).
 *
 * Tabs (auto-created on first use):
 *   Bookings       - one row per booking, the first 11 columns are the ones the owner reads
 *   Settings       - key | JSON value | updated at   (services, staff, hours, rules, ...)
 *   Notifications  - WhatsApp delivery log
 *
 * All writes use valueInputOption=RAW so customer text such as "=HYPERLINK(...)" can never be
 * evaluated as a formula. Bookings are never deleted (row numbers stay stable); rejected
 * bookings are marked "Rejected".
 */

export const BOOKING_HEADERS = [
  "Booking ID",
  "Customer Name",
  "Phone",
  "Services",
  "Total Amount",
  "Booking Date",
  "Booking Time",
  "Assigned Barber",
  "Booking Status",
  "WhatsApp Status",
  "Created At",
  // --- helper columns used by the app ---
  "End Time",
  "Duration (min)",
  "Notes",
  "Service IDs",
  "Barber ID",
  "Idempotency Key",
  "Customer WhatsApp Consent",
  "Updated At",
  "Customer Msg Status",
] as const;

export const LOG_HEADERS = [
  "Log ID",
  "Created At",
  "Booking ID",
  "Kind",
  "Event",
  "Recipient",
  "Status",
  "Attempts",
  "Last Attempt",
  "Next Retry",
  "Message ID",
  "Error",
  "Retryable",
] as const;

const SETTINGS_HEADERS = ["Key", "Value (JSON)", "Updated At"] as const;

const TABS = {
  bookings: { name: "Bookings", headers: BOOKING_HEADERS },
  settings: { name: "Settings", headers: SETTINGS_HEADERS },
  logs: { name: "Notifications", headers: LOG_HEADERS },
} as const;

const BOOKING_STATUSES: BookingStatus[] = ["Pending", "Confirmed", "Completed", "Cancelled", "Rejected"];
const NOTIFY_STATUSES: NotifyStatus[] = ["Pending", "Sent", "Delivered", "Read", "Failed", "Skipped"];

/* ---------- config ---------- */

export function sheetsConfigured(): boolean {
  return Boolean(process.env.GOOGLE_SHEETS_ID && process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY);
}

function privateKey(): string {
  let key = (process.env.GOOGLE_PRIVATE_KEY || "").trim().replace(/^"|"$/g, "");
  if (!key.includes("BEGIN")) {
    // allow base64-encoded PEM
    try {
      key = Buffer.from(key, "base64").toString("utf8");
    } catch {
      /* fall through */
    }
  }
  return key.replace(/\\n/g, "\n");
}

/* ---------- auth ---------- */

let tokenCache: { token: string; expiresAt: number } | null = null;

const b64url = (input: Buffer | string) =>
  Buffer.from(input).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

async function accessToken(force = false): Promise<string> {
  if (!force && tokenCache && tokenCache.expiresAt - 60_000 > Date.now()) return tokenCache.token;
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  };
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify(claims))}`;
  const signature = crypto.createSign("RSA-SHA256").update(unsigned).sign(privateKey());
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${b64url(signature)}`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new SheetsError(res.status, `Google auth failed (${res.status}). Check the service account email/private key.`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return tokenCache.token;
}

export class SheetsError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "SheetsError";
  }
}

/* ---------- REST helper ---------- */

async function api<T>(method: "GET" | "POST" | "PUT", path: string, body?: unknown, query?: Record<string, string>): Promise<T> {
  const id = process.env.GOOGLE_SHEETS_ID as string;
  const qs = query ? `?${new URLSearchParams(query)}` : "";
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${id}${path}${qs}`;
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${await accessToken(attempt > 0 && lastError instanceof SheetsError && lastError.status === 401)}`, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) return (await res.json()) as T;
      const text = await res.text();
      const err = new SheetsError(res.status, `Sheets API ${res.status}: ${text.slice(0, 300)}`);
      if (res.status === 401 || res.status === 429 || res.status >= 500) {
        lastError = err;
      } else {
        throw err;
      }
    } catch (e) {
      if (e instanceof SheetsError && e.status < 500 && e.status !== 429 && e.status !== 401) throw e;
      lastError = e;
    }
    await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
  }
  throw lastError instanceof Error ? lastError : new Error("Sheets API request failed");
}

const enc = encodeURIComponent;

/* ---------- schema bootstrap ---------- */

let schemaReady: Promise<void> | null = null;

function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = bootstrap().catch((e) => {
      schemaReady = null; // retry next time
      throw e;
    });
  }
  return schemaReady;
}

async function bootstrap() {
  const meta = await api<{ sheets?: { properties: { title: string; sheetId: number } }[] }>("GET", "", undefined, {
    fields: "sheets.properties(title,sheetId)",
  });
  const have = new Set((meta.sheets ?? []).map((s) => s.properties.title));
  const missing = Object.values(TABS).filter((t) => !have.has(t.name));
  if (missing.length) {
    try {
      const res = await api<{ replies: { addSheet?: { properties: { sheetId: number; title: string } } }[] }>("POST", ":batchUpdate", {
        requests: missing.map((t) => ({ addSheet: { properties: { title: t.name, gridProperties: { frozenRowCount: 1 } } } })),
      });
      // bold header + status dropdown on the Bookings tab
      const styleRequests: unknown[] = [];
      for (const reply of res.replies) {
        const p = reply.addSheet?.properties;
        if (!p) continue;
        styleRequests.push({
          repeatCell: {
            range: { sheetId: p.sheetId, startRowIndex: 0, endRowIndex: 1 },
            cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.12, green: 0.3, blue: 0.23 } , horizontalAlignment: "LEFT" } },
            fields: "userEnteredFormat(textFormat,backgroundColor,horizontalAlignment)",
          },
        });
        if (p.title === TABS.bookings.name) {
          styleRequests.push({
            setDataValidation: {
              range: { sheetId: p.sheetId, startRowIndex: 1, startColumnIndex: 8, endColumnIndex: 9 },
              rule: { condition: { type: "ONE_OF_LIST", values: BOOKING_STATUSES.map((v) => ({ userEnteredValue: v })) }, showCustomUi: true, strict: false },
            },
          });
        }
      }
      if (styleRequests.length) await api("POST", ":batchUpdate", { requests: styleRequests });
    } catch (e) {
      // another instance created the tabs first - that's fine
      if (!(e instanceof SheetsError && e.status === 400 && /already exists/i.test(e.message))) throw e;
    }
  }
  // make sure every tab has its header row
  const ranges = Object.values(TABS).map((t) => `${t.name}!A1:A1`);
  const probe = await api<{ valueRanges: { values?: string[][] }[] }>(
    "GET",
    `/values:batchGet?${ranges.map((r) => `ranges=${enc(r)}`).join("&")}`
  );
  const writes: { range: string; values: string[][] }[] = [];
  Object.values(TABS).forEach((t, i) => {
    if (!probe.valueRanges[i]?.values?.[0]?.[0]) writes.push({ range: `${t.name}!A1`, values: [[...t.headers]] });
  });
  if (writes.length) await api("POST", "/values:batchUpdate", { valueInputOption: "RAW", data: writes });
}

/* ---------- row mapping ---------- */

const colLetter = (i: number) => String.fromCharCode(65 + i); // up to column Z is plenty

const BOOKING_LAST_COL = colLetter(BOOKING_HEADERS.length - 1);
const LOG_LAST_COL = colLetter(LOG_HEADERS.length - 1);

type BookingFieldCol = { [K in keyof NewBookingRecord]: number };
const FIELD_COL: BookingFieldCol = {
  bookingId: 0,
  customerName: 1,
  phone: 2,
  servicesText: 3,
  totalAmount: 4,
  date: 5,
  time: 6,
  barberName: 7,
  status: 8,
  whatsappStatus: 9,
  createdAt: 10,
  endTime: 11,
  durationMin: 12,
  notes: 13,
  serviceIds: 14,
  barberId: 15,
  idempotencyKey: 16,
  customerConsent: 17,
  updatedAt: 18,
  customerMsgStatus: 19,
};

function cellValue(field: keyof NewBookingRecord, record: Partial<NewBookingRecord>): string | number {
  const v = record[field];
  switch (field) {
    case "serviceIds":
      return (v as string[] | undefined)?.join(",") ?? "";
    case "customerConsent":
      return v ? "Yes" : "No";
    case "totalAmount":
    case "durationMin":
      return Number(v ?? 0);
    default:
      return (v as string | undefined) ?? "";
  }
}

function bookingToRow(r: NewBookingRecord): (string | number)[] {
  const row: (string | number)[] = [];
  (Object.keys(FIELD_COL) as (keyof NewBookingRecord)[]).forEach((f) => {
    row[FIELD_COL[f]] = cellValue(f, r);
  });
  return row;
}

const pick = <T extends string>(v: string | undefined, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;

function rowToBooking(row: string[], seq: number): BookingRecord | null {
  const g = (f: keyof NewBookingRecord) => String(row[FIELD_COL[f]] ?? "").trim();
  if (!g("bookingId")) return null;
  return {
    seq,
    bookingId: g("bookingId"),
    customerName: g("customerName"),
    phone: g("phone"),
    servicesText: g("servicesText"),
    serviceIds: g("serviceIds") ? g("serviceIds").split(",") : [],
    totalAmount: Number(g("totalAmount")) || 0,
    date: g("date"),
    time: g("time"),
    endTime: g("endTime"),
    durationMin: Number(g("durationMin")) || 0,
    barberId: g("barberId"),
    barberName: g("barberName"),
    status: pick(g("status"), BOOKING_STATUSES, "Pending"),
    whatsappStatus: pick(g("whatsappStatus"), NOTIFY_STATUSES, "Pending"),
    customerMsgStatus: pick(g("customerMsgStatus"), NOTIFY_STATUSES, "Skipped"),
    createdAt: g("createdAt"),
    updatedAt: g("updatedAt"),
    notes: String(row[FIELD_COL.notes] ?? ""),
    idempotencyKey: g("idempotencyKey"),
    customerConsent: g("customerConsent").toLowerCase() === "yes",
  };
}

const LOG_FIELDS: (keyof NotificationLog)[] = [
  "id",
  "createdAt",
  "bookingId",
  "kind",
  "event",
  "to",
  "status",
  "attempts",
  "lastAttemptAt",
  "nextRetryAt",
  "messageId",
  "error",
  "retryable",
];

function logCell(field: keyof NotificationLog, v: NotificationLog[keyof NotificationLog]): string | number {
  if (field === "retryable") return v ? "Yes" : "No";
  if (field === "attempts") return Number(v ?? 0);
  return String(v ?? "");
}

function logToRow(l: NotificationLog) {
  return LOG_FIELDS.map((f) => logCell(f, l[f]));
}

function rowToLog(row: string[]): NotificationLog | null {
  if (!row[0]) return null;
  const g = (i: number) => String(row[i] ?? "");
  return {
    id: g(0),
    createdAt: g(1),
    bookingId: g(2),
    kind: (g(3) || "owner_new_booking") as NotificationKind,
    event: g(4),
    to: g(5),
    status: pick(g(6), NOTIFY_STATUSES, "Pending"),
    attempts: Number(g(7)) || 0,
    lastAttemptAt: g(8),
    nextRetryAt: g(9),
    messageId: g(10),
    error: g(11),
    retryable: g(12).toLowerCase() === "yes",
  };
}

/* ---------- store ---------- */

async function findRow(tab: string, keyCol: string, key: string): Promise<number | null> {
  const res = await api<{ values?: string[][] }>("GET", `/values/${enc(`${tab}!${keyCol}2:${keyCol}`)}`);
  const idx = (res.values ?? []).findIndex((r) => r[0] === key);
  return idx < 0 ? null : idx + 2;
}

export class SheetsStore implements Store {
  readonly driver = "sheets" as const;

  async listBookings(): Promise<BookingRecord[]> {
    await ensureSchema();
    const res = await api<{ values?: string[][] }>("GET", `/values/${enc(`${TABS.bookings.name}!A2:${BOOKING_LAST_COL}`)}`);
    const out: BookingRecord[] = [];
    (res.values ?? []).forEach((row, i) => {
      const rec = rowToBooking(row, i + 2);
      if (rec) out.push(rec);
    });
    return out;
  }

  async appendBooking(record: NewBookingRecord): Promise<BookingRecord> {
    await ensureSchema();
    const res = await api<{ updates?: { updatedRange?: string } }>(
      "POST",
      `/values/${enc(`${TABS.bookings.name}!A1:${BOOKING_LAST_COL}1`)}:append`,
      { values: [bookingToRow(record)] },
      { valueInputOption: "RAW", insertDataOption: "INSERT_ROWS" }
    );
    const range = res.updates?.updatedRange ?? "";
    const m = range.match(/!([A-Z]+)(\d+)(?::[A-Z]+(\d+))?$/);
    if (!m) throw new SheetsError(500, `Could not determine appended row from "${range}"`);
    return { ...record, seq: Number(m[2]) };
  }

  async updateBooking(bookingId: string, patch: Partial<NewBookingRecord>): Promise<BookingRecord | null> {
    await ensureSchema();
    const row = await findRow(TABS.bookings.name, "A", bookingId);
    if (!row) return null;
    const fields = Object.keys(patch).filter((f) => f in FIELD_COL) as (keyof NewBookingRecord)[];
    if (fields.length) {
      await api("POST", "/values:batchUpdate", {
        valueInputOption: "RAW",
        data: fields.map((f) => ({
          range: `${TABS.bookings.name}!${colLetter(FIELD_COL[f])}${row}`,
          values: [[cellValue(f, patch)]],
        })),
      });
    }
    const fresh = await api<{ values?: string[][] }>("GET", `/values/${enc(`${TABS.bookings.name}!A${row}:${BOOKING_LAST_COL}${row}`)}`);
    return rowToBooking(fresh.values?.[0] ?? [], row);
  }

  async readSettings(): Promise<Record<string, unknown>> {
    await ensureSchema();
    const res = await api<{ values?: string[][] }>("GET", `/values/${enc(`${TABS.settings.name}!A2:B`)}`);
    const out: Record<string, unknown> = {};
    for (const [key, value] of res.values ?? []) {
      if (!key || !value) continue;
      try {
        out[key] = JSON.parse(value);
      } catch {
        /* ignore corrupt cell - defaults apply */
      }
    }
    return out;
  }

  async writeSetting(key: string, value: unknown): Promise<void> {
    await ensureSchema();
    const json = JSON.stringify(value);
    if (json.length > 45_000) throw new Error(`Setting "${key}" is too large for a spreadsheet cell`);
    const row = await findRow(TABS.settings.name, "A", key);
    const updatedAt = new Date().toISOString();
    if (row) {
      await api("POST", "/values:batchUpdate", {
        valueInputOption: "RAW",
        data: [{ range: `${TABS.settings.name}!B${row}:C${row}`, values: [[json, updatedAt]] }],
      });
    } else {
      await api("POST", `/values/${enc(`${TABS.settings.name}!A1:C1`)}:append`, { values: [[key, json, updatedAt]] }, { valueInputOption: "RAW", insertDataOption: "INSERT_ROWS" });
    }
  }

  async appendLog(entry: NotificationLog): Promise<void> {
    await ensureSchema();
    await api("POST", `/values/${enc(`${TABS.logs.name}!A1:${LOG_LAST_COL}1`)}:append`, { values: [logToRow(entry)] }, { valueInputOption: "RAW", insertDataOption: "INSERT_ROWS" });
  }

  async listLogs(limit = 200): Promise<NotificationLog[]> {
    await ensureSchema();
    const res = await api<{ values?: string[][] }>("GET", `/values/${enc(`${TABS.logs.name}!A2:${LOG_LAST_COL}`)}`);
    const logs: NotificationLog[] = [];
    for (const row of res.values ?? []) {
      const l = rowToLog(row);
      if (l) logs.push(l);
    }
    return logs.reverse().slice(0, limit);
  }

  async updateLog(id: string, patch: Partial<NotificationLog>): Promise<NotificationLog | null> {
    await ensureSchema();
    const row = await findRow(TABS.logs.name, "A", id);
    if (!row) return null;
    const fields = Object.keys(patch).filter((f) => LOG_FIELDS.includes(f as keyof NotificationLog) && f !== "id") as (keyof NotificationLog)[];
    if (fields.length) {
      await api("POST", "/values:batchUpdate", {
        valueInputOption: "RAW",
        data: fields.map((f) => ({
          range: `${TABS.logs.name}!${colLetter(LOG_FIELDS.indexOf(f))}${row}`,
          values: [[logCell(f, patch[f] as NotificationLog[keyof NotificationLog])]],
        })),
      });
    }
    const fresh = await api<{ values?: string[][] }>("GET", `/values/${enc(`${TABS.logs.name}!A${row}:${LOG_LAST_COL}${row}`)}`);
    return rowToLog(fresh.values?.[0] ?? []);
  }
}
