import "server-only";
import { NextResponse } from "next/server";

const NO_STORE = { "Cache-Control": "no-store" };

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(data, { status, headers: { ...NO_STORE, ...headers } });
}

export interface ApiError {
  ok: false;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
}

export function apiError(status: number, code: string, message: string, extra: Partial<ApiError> = {}, headers: Record<string, string> = {}) {
  return json({ ok: false, code, message, ...extra } satisfies ApiError, status, headers);
}

/** Reads a JSON body with a hard size cap. Returns undefined when invalid/too large. */
export async function readJson(request: Request, maxBytes = 8_192): Promise<unknown | undefined> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) return undefined;
  try {
    const text = await request.text();
    if (text.length > maxBytes) return undefined;
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
