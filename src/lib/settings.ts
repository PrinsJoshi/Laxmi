import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_SETTINGS, WEEKLY_HOLIDAY } from "@/config/defaults";
import { SALON } from "@/config/salon";
import { getStore } from "@/lib/storage";
import type { SalonSettings } from "@/lib/types";
import {
  holidaysSchema,
  hoursSchema,
  rulesSchema,
  servicesSchema,
  staffSchema,
  whatsappSettingsSchema,
} from "@/lib/validation";

export const SETTINGS_TAG = "salon-settings";

export type SettingsKey = keyof SalonSettings;
const SCHEMAS = {
  services: servicesSchema,
  staff: staffSchema,
  hours: hoursSchema,
  holidays: holidaysSchema,
  rules: rulesSchema,
  whatsapp: whatsappSettingsSchema,
} as const;

/** Defaults + environment based defaults (never secrets). */
export function baseSettings(): SalonSettings {
  const base = structuredClone(DEFAULT_SETTINGS);
  base.whatsapp.ownerNumber = (process.env.WHATSAPP_OWNER_NUMBER || SALON.whatsapp).replace(/\D/g, "");
  if (process.env.WHATSAPP_OWNER_TEMPLATE) base.whatsapp.ownerTemplate = process.env.WHATSAPP_OWNER_TEMPLATE;
  if (process.env.WHATSAPP_CUSTOMER_TEMPLATE) base.whatsapp.customerTemplate = process.env.WHATSAPP_CUSTOMER_TEMPLATE;
  if (process.env.WHATSAPP_TEMPLATE_LANGUAGE) base.whatsapp.templateLanguage = process.env.WHATSAPP_TEMPLATE_LANGUAGE;
  if (process.env.WHATSAPP_MODE === "text") base.whatsapp.mode = "text";
  return base;
}

/** Merges stored values over the defaults. Invalid stored values are ignored (defaults apply). */
export function mergeSettings(stored: Record<string, unknown>): SalonSettings {
  const out = baseSettings();
  for (const key of Object.keys(SCHEMAS) as SettingsKey[]) {
    if (!(key in stored)) continue;
    const parsed = SCHEMAS[key].safeParse(stored[key]);
    if (parsed.success) (out as unknown as Record<string, unknown>)[key] = parsed.data;
    else console.warn(`[settings] ignoring invalid stored "${key}"`);
  }
  // Tuesday can never be re-opened
  out.hours = out.hours.map((h, i) => (i === WEEKLY_HOLIDAY ? { ...h, closed: true } : h));
  out.services = [...out.services].sort((a, b) => a.sort - b.sort);
  return out;
}

/** Always reads from the database (use for anything that must be exact: booking, admin). */
export async function getSettingsFresh(): Promise<SalonSettings> {
  return mergeSettings(await getStore().readSettings());
}

async function getSettingsCached(): Promise<SalonSettings> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 120, expire: 3600 });
  cacheTag(SETTINGS_TAG);
  // throws on failure so a transient outage is never cached
  return getSettingsFresh();
}

/** Cached (2 min) settings for public pages. Falls back to defaults if the database is unreachable. */
export async function getSettings(): Promise<SalonSettings> {
  try {
    return await getSettingsCached();
  } catch (e) {
    console.error("[settings] falling back to defaults:", e instanceof Error ? e.message : e);
    return baseSettings();
  }
}

export async function saveSetting<K extends SettingsKey>(key: K, value: SalonSettings[K]): Promise<void> {
  await getStore().writeSetting(key, value);
}

/** What the browser is allowed to know. */
export interface PublicSettings {
  services: SalonSettings["services"];
  hours: SalonSettings["hours"];
  holidays: SalonSettings["holidays"];
  rules: Pick<SalonSettings["rules"], "slotIntervalMin" | "leadTimeMin" | "maxAdvanceDays" | "autoConfirm">;
  customerWhatsApp: boolean;
}

export function toPublicSettings(s: SalonSettings): PublicSettings {
  return {
    services: s.services.filter((x) => x.active),
    hours: s.hours.map((h, i) => (i === WEEKLY_HOLIDAY ? { ...h, closed: true } : h)),
    holidays: s.holidays,
    rules: {
      slotIntervalMin: s.rules.slotIntervalMin,
      leadTimeMin: s.rules.leadTimeMin,
      maxAdvanceDays: s.rules.maxAdvanceDays,
      autoConfirm: s.rules.autoConfirm,
    },
    customerWhatsApp: s.whatsapp.customerNotifications,
  };
}
