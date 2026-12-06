export type ServiceCategory = "hair" | "beard" | "spa";
export type ServiceImageKey = "haircut" | "beard-shave" | "head-massage" | "hair-spa" | "facial" | "hair-color";

export interface Service {
  /** URL slug and stable identifier, e.g. "classic-haircut" */
  id: string;
  name: string;
  /** Price in INR. Shown as "Starting ₹x" when `priceFrom` is true. */
  price: number;
  priceFrom?: boolean;
  durationMin: number;
  category: ServiceCategory;
  image: ServiceImageKey;
  description: string;
  includes: string[];
  popular?: boolean;
  active: boolean;
  sort: number;
}

export interface Barber {
  id: string;
  name: string;
  active: boolean;
  /** weekdays (0 = Sunday ... 6 = Saturday) on which this barber does not work */
  offDays: number[];
}

export interface DayHours {
  closed: boolean;
  /** "HH:mm" 24h */
  open: string;
  close: string;
}

export interface Holiday {
  date: string;
  reason?: string;
}

export interface BookingRules {
  slotIntervalMin: number;
  /** minimum notice before a same-day slot can be booked */
  leadTimeMin: number;
  maxAdvanceDays: number;
  maxActivePerPhone: number;
  /** when true, new bookings skip "Pending" and become "Confirmed" immediately */
  autoConfirm: boolean;
}

export interface WhatsAppSettings {
  ownerNumber: string;
  ownerNotifications: boolean;
  /** customer messages are only ever sent when this is on AND the customer ticked the consent box */
  customerNotifications: boolean;
  ownerTemplate: string;
  customerTemplate: string;
  templateLanguage: string;
  /** "template" = approved Utility template (production). "text" = free-form text, only works inside the 24h window (testing). */
  mode: "template" | "text";
}

export interface SalonSettings {
  services: Service[];
  staff: Barber[];
  /** index 0 = Sunday ... 6 = Saturday */
  hours: DayHours[];
  holidays: Holiday[];
  rules: BookingRules;
  whatsapp: WhatsAppSettings;
}

export type BookingStatus = "Pending" | "Confirmed" | "Completed" | "Cancelled" | "Rejected";

export const BLOCKING_STATUSES: readonly BookingStatus[] = ["Pending", "Confirmed", "Completed"];

export type NotifyStatus = "Pending" | "Sent" | "Delivered" | "Read" | "Failed" | "Skipped";

export interface BookingRecord {
  /** insertion order (1-based sheet row for Google Sheets). Defines who "got there first". */
  seq: number;
  bookingId: string;
  customerName: string;
  /** 10-digit Indian mobile number */
  phone: string;
  /** human readable list, e.g. "Classic Haircut, Beard Trimming" */
  servicesText: string;
  serviceIds: string[];
  totalAmount: number;
  date: string;
  time: string;
  endTime: string;
  durationMin: number;
  barberId: string;
  barberName: string;
  status: BookingStatus;
  /** status of the WhatsApp alert to the salon owner */
  whatsappStatus: NotifyStatus;
  /** status of the (optional, consent based) WhatsApp message to the customer */
  customerMsgStatus: NotifyStatus;
  createdAt: string;
  updatedAt: string;
  notes: string;
  idempotencyKey: string;
  customerConsent: boolean;
}

export type NewBookingRecord = Omit<BookingRecord, "seq">;

export type NotificationKind = "owner_new_booking" | "customer_update" | "test";

export interface NotificationLog {
  id: string;
  createdAt: string;
  bookingId: string;
  kind: NotificationKind;
  /** customer event for kind = customer_update (received | confirmed | cancelled | rescheduled | completed) */
  event: string;
  /** masked recipient, e.g. 91••••••7026 */
  to: string;
  status: NotifyStatus;
  attempts: number;
  lastAttemptAt: string;
  nextRetryAt: string;
  messageId: string;
  error: string;
  retryable: boolean;
}

export interface Store {
  readonly driver: "sheets" | "file" | "memory";
  listBookings(): Promise<BookingRecord[]>;
  appendBooking(record: NewBookingRecord): Promise<BookingRecord>;
  updateBooking(bookingId: string, patch: Partial<NewBookingRecord>): Promise<BookingRecord | null>;
  readSettings(): Promise<Record<string, unknown>>;
  writeSetting(key: string, value: unknown): Promise<void>;
  appendLog(entry: NotificationLog): Promise<void>;
  listLogs(limit?: number): Promise<NotificationLog[]>;
  updateLog(id: string, patch: Partial<NotificationLog>): Promise<NotificationLog | null>;
}
