import { DEFAULT_SETTINGS } from "@/config/defaults";
import { MemoryStore } from "@/lib/storage/json-store";
import type { BookingRecord, NewBookingRecord, SalonSettings, Store } from "@/lib/types";
import type { CreateBookingInput } from "@/lib/validation";

/** Monday 7 Dec 2026, 09:30 IST */
export const NOW = new Date("2026-12-07T04:00:00Z");
export const clock = () => NOW;
export const MONDAY = "2026-12-07";
export const TUESDAY = "2026-12-08";
export const WEDNESDAY = "2026-12-09";

export function settings(over: Partial<SalonSettings> = {}): SalonSettings {
  const s = structuredClone(DEFAULT_SETTINGS);
  s.whatsapp.ownerNumber = "917737757026";
  return { ...s, ...over };
}

let n = 0;
export function input(over: Partial<CreateBookingInput> = {}): CreateBookingInput {
  n++;
  return {
    serviceIds: ["classic-haircut"],
    date: WEDNESDAY,
    time: "10:00",
    customerName: "Rahul Sharma",
    phone: "9876543210",
    notes: "",
    consent: false,
    idempotencyKey: `test-key-${String(n).padStart(6, "0")}-abcdefghij`,
    ...over,
  };
}

export function newStore(): MemoryStore {
  return new MemoryStore();
}

/** Wraps a store so every call yields to the event loop for a random time - maximises interleaving. */
export function jittery(store: Store, maxMs = 8): Store {
  const wait = () => new Promise((r) => setTimeout(r, Math.random() * maxMs));
  return new Proxy(store, {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver);
      if (typeof v !== "function") return v;
      return async (...args: unknown[]) => {
        await wait();
        const out = await (v as (...a: unknown[]) => unknown).apply(target, args);
        await wait();
        return out;
      };
    },
  });
}

export function rawBooking(over: Partial<NewBookingRecord> = {}): NewBookingRecord {
  return {
    bookingId: `LHA-261207-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    customerName: "Seed",
    phone: "9000000000",
    servicesText: "Classic Haircut",
    serviceIds: ["classic-haircut"],
    totalAmount: 120,
    date: WEDNESDAY,
    time: "10:00",
    endTime: "10:25",
    durationMin: 25,
    barberId: "barber-1",
    barberName: "Barber 1",
    status: "Confirmed",
    whatsappStatus: "Sent",
    customerMsgStatus: "Skipped",
    createdAt: "2026-12-07T09:30:00+05:30",
    updatedAt: "2026-12-07T09:30:00+05:30",
    notes: "",
    idempotencyKey: `seed-${Math.random().toString(36).slice(2)}-xxxxxxxxxx`,
    customerConsent: false,
    ...over,
  };
}

export type { BookingRecord };
