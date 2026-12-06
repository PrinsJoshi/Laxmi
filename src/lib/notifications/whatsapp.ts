import "server-only";

/**
 * Thin, secure client for the Meta WhatsApp Cloud API.
 *  - the access token only ever lives in server-side environment variables
 *  - success is only reported when Meta answers 2xx AND returns a message id
 *  - failures are classified as retryable (network, 5xx, rate limits) or permanent
 *    (bad token, unapproved template, recipient not allowed ...)
 */

export interface WhatsAppEnv {
  token: string;
  phoneNumberId: string;
  version: string;
  base: string;
}

export function whatsappEnv(): WhatsAppEnv | null {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) return null;
  return {
    token,
    phoneNumberId,
    version: process.env.WHATSAPP_API_VERSION || "v23.0",
    base: (process.env.WHATSAPP_API_BASE || "https://graph.facebook.com").replace(/\/$/, ""),
  };
}

export const whatsappConfigured = () => whatsappEnv() !== null;

export interface SendResult {
  ok: boolean;
  messageId?: string;
  retryable?: boolean;
  code?: number | string;
  error?: string;
}

/** Template variables cannot contain newlines/tabs or long runs of spaces, and must not be empty. */
export function sanitizeParam(value: string | number, max = 250): string {
  const s = String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim()
    .slice(0, max);
  return s || "-";
}

export function maskNumber(n: string): string {
  const d = n.replace(/\D/g, "");
  return d.length > 6 ? `${d.slice(0, 2)}${"•".repeat(d.length - 6)}${d.slice(-4)}` : d;
}

/** Meta error codes worth retrying (temporary / throttling). Everything else 4xx is permanent. */
const RETRYABLE_CODES = new Set([1, 2, 4, 17, 32, 613, 80007, 130429, 131056]);

async function post(env: WhatsAppEnv, body: Record<string, unknown>): Promise<SendResult> {
  let res: Response;
  try {
    res = await fetch(`${env.base}/${env.version}/${env.phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", ...body }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    return { ok: false, retryable: true, code: "NETWORK", error: `Network error: ${e instanceof Error ? e.message : "request failed"}` };
  }

  let json: { messages?: { id?: string }[]; error?: { message?: string; code?: number; error_data?: { details?: string } } } | null = null;
  try {
    json = await res.json();
  } catch {
    /* non JSON body */
  }

  const messageId = json?.messages?.[0]?.id;
  if (res.ok && messageId) return { ok: true, messageId };

  if (res.ok) {
    // 2xx without a message id: treat as failure - we cannot prove Meta accepted it
    return { ok: false, retryable: true, code: "NO_MESSAGE_ID", error: "WhatsApp API answered without a message id" };
  }
  const code = json?.error?.code;
  const detail = json?.error?.error_data?.details ?? json?.error?.message ?? `HTTP ${res.status}`;
  const retryable = res.status >= 500 || res.status === 429 || (code !== undefined && RETRYABLE_CODES.has(code));
  return { ok: false, retryable, code: code ?? res.status, error: String(detail).slice(0, 300) };
}

export async function sendTemplate(opts: { to: string; template: string; language: string; params: (string | number)[] }): Promise<SendResult> {
  const env = whatsappEnv();
  if (!env) return { ok: false, retryable: false, code: "NOT_CONFIGURED", error: "WhatsApp credentials are not configured" };
  return post(env, {
    to: opts.to.replace(/\D/g, ""),
    type: "template",
    template: {
      name: opts.template,
      language: { code: opts.language },
      components: [{ type: "body", parameters: opts.params.map((p) => ({ type: "text", text: sanitizeParam(p) })) }],
    },
  });
}

export async function sendText(opts: { to: string; body: string }): Promise<SendResult> {
  const env = whatsappEnv();
  if (!env) return { ok: false, retryable: false, code: "NOT_CONFIGURED", error: "WhatsApp credentials are not configured" };
  return post(env, { to: opts.to.replace(/\D/g, ""), type: "text", text: { preview_url: false, body: opts.body.slice(0, 1500) } });
}
