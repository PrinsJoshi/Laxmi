import "server-only";
import { getSettingsFresh } from "@/lib/settings";
import { getStore } from "@/lib/storage";
import type { Deps } from "@/lib/booking/service";
import type { NotifyDeps } from "@/lib/notifications/dispatch";
import type { BookingRecord } from "@/lib/types";

/** Everything the booking/notification services need, with settings read fresh from the database. */
export async function freshDeps(): Promise<Deps & NotifyDeps> {
  const store = getStore();
  const settings = await getSettingsFresh();
  return { store, settings };
}

/**
 * Tiny per-instance cache for the bookings list used by the PUBLIC availability endpoint, so
 * a burst of visitors does not exhaust the Google Sheets read quota. Never used for writes.
 */
declare global {
  var __laxmiBookingsCache: { at: number; promise: Promise<BookingRecord[]> } | undefined;
}
const TTL_MS = 4000;

export function cachedBookings(): Promise<BookingRecord[]> {
  const c = globalThis.__laxmiBookingsCache;
  if (c && Date.now() - c.at < TTL_MS) return c.promise;
  const promise = getStore().listBookings();
  globalThis.__laxmiBookingsCache = { at: Date.now(), promise };
  promise.catch(() => {
    if (globalThis.__laxmiBookingsCache?.promise === promise) globalThis.__laxmiBookingsCache = undefined;
  });
  return promise;
}

export function invalidateBookingsCache() {
  globalThis.__laxmiBookingsCache = undefined;
}
