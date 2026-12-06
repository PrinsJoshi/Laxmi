import { z } from "zod";
import { DATE_RE, TIME_RE, isValidDate, toMinutes } from "@/lib/time";

/* ---------- primitives ---------- */

/** Strips +91 / 91 / 0 prefixes and non-digits. Returns the 10 digit number or null. */
export function normalizeIndianPhone(input: string): string | null {
  let d = String(input ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number");

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Please enter your name")
  .max(60, "Name is too long")
  .regex(/^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u, "Name can only contain letters and spaces");

/** Notes are free text from the public: strip control chars and spreadsheet-formula prefixes. */
export const notesSchema = z
  .string()
  .max(300, "Notes can be up to 300 characters")
  .transform((v) =>
    v
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .trim()
      .replace(/^[=+\-@]+/, "")
  );

export const dateSchema = z
  .string()
  .regex(DATE_RE, "Pick a date")
  .refine(isValidDate, "Pick a valid date");

export const timeSchema = z.string().regex(TIME_RE, "Pick a time");

export const idempotencyKeySchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{16,64}$/, "Invalid request key");

/** LHA-YYMMDD-XXXX. Alphabet skips look-alikes (I, L, O, 0, 1). */
export const BOOKING_ID_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const BOOKING_ID_RE = /^LHA-\d{6}-[A-HJKMNP-Z2-9]{4}$/;
export const bookingIdSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(BOOKING_ID_RE, "Enter your booking ID, e.g. LHA-251205-K7M2");

/* ---------- public booking ---------- */

export const createBookingSchema = z.object({
  serviceIds: z
    .array(z.string().min(1).max(60))
    .min(1, "Select at least one service")
    .max(10, "Too many services selected")
    .refine((ids) => new Set(ids).size === ids.length, "Duplicate services"),
  date: dateSchema,
  time: timeSchema,
  customerName: nameSchema,
  phone: phoneSchema,
  notes: notesSchema,
  /** customer ticked "send my booking updates on WhatsApp" */
  consent: z.boolean(),
  idempotencyKey: idempotencyKeySchema,
  /** honeypot - real users never see or fill this */
  website: z.string().max(0).optional(),
});
export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const trackSchema = z.object({
  bookingId: bookingIdSchema,
  phone: phoneSchema,
});
export type TrackInput = z.infer<typeof trackSchema>;

/* ---------- admin ---------- */

const slug = z
  .string()
  .trim()
  .min(2)
  .max(50)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes");

export const serviceSchema = z.object({
  id: slug,
  name: z.string().trim().min(2, "Name is required").max(60),
  price: z.number().int("Whole rupees only").min(0).max(100000),
  priceFrom: z.boolean().optional(),
  durationMin: z
    .number()
    .int()
    .min(5, "At least 5 minutes")
    .max(480)
    .refine((n) => n % 5 === 0, "Use a multiple of 5 minutes"),
  category: z.enum(["hair", "beard", "spa"]),
  image: z.enum(["haircut", "beard-shave", "head-massage", "hair-spa", "facial", "hair-color"]),
  description: z.string().trim().max(300),
  includes: z.array(z.string().trim().min(1).max(80)).max(8),
  popular: z.boolean().optional(),
  active: z.boolean(),
  sort: z.number().int().min(0).max(10000),
});

export const servicesSchema = z
  .array(serviceSchema)
  .min(1, "Keep at least one service")
  .max(60)
  .refine((list) => new Set(list.map((s) => s.id)).size === list.length, "Service IDs must be unique");

export const staffMemberSchema = z.object({
  id: slug,
  name: z.string().trim().min(2, "Name is required").max(40),
  active: z.boolean(),
  offDays: z.array(z.number().int().min(0).max(6)).max(6),
});
export const staffSchema = z
  .array(staffMemberSchema)
  .min(1, "Add at least one barber")
  .max(10)
  .refine((list) => new Set(list.map((s) => s.id)).size === list.length, "Staff IDs must be unique");

export const dayHoursSchema = z
  .object({
    closed: z.boolean(),
    open: timeSchema,
    close: timeSchema,
  })
  .refine((d) => d.closed || toMinutes(d.open) < toMinutes(d.close), "Closing time must be after opening time");
export const hoursSchema = z.array(dayHoursSchema).length(7);

export const holidaySchema = z.object({
  date: dateSchema,
  reason: z.string().trim().max(60).optional(),
});
export const holidaysSchema = z.array(holidaySchema).max(200);

export const rulesSchema = z.object({
  slotIntervalMin: z.number().int().refine((n) => [5, 10, 15, 20, 30, 60].includes(n), "Choose 5, 10, 15, 20, 30 or 60"),
  leadTimeMin: z.number().int().min(0).max(1440),
  maxAdvanceDays: z.number().int().min(1).max(180),
  maxActivePerPhone: z.number().int().min(1).max(20),
  autoConfirm: z.boolean(),
});

export const whatsappSettingsSchema = z.object({
  ownerNumber: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v === "" || /^\d{10,15}$/.test(v), "Use country code + number, e.g. 917737757026"),
  ownerNotifications: z.boolean(),
  customerNotifications: z.boolean(),
  ownerTemplate: z.string().trim().regex(/^[a-z0-9_]{1,512}$/, "Lowercase letters, numbers, underscores"),
  customerTemplate: z.string().trim().regex(/^[a-z0-9_]{1,512}$/, "Lowercase letters, numbers, underscores"),
  templateLanguage: z.string().trim().regex(/^[a-z]{2}(_[A-Z]{2})?$/, "e.g. en or en_US"),
  mode: z.enum(["template", "text"]),
});

export const rescheduleSchema = z.object({
  bookingId: bookingIdSchema,
  date: dateSchema,
  time: timeSchema,
});

export const bookingStatusSchema = z.enum(["Pending", "Confirmed", "Completed", "Cancelled"]);

/* ---------- helpers ---------- */

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
