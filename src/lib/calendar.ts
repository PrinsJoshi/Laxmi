/** Calendar helpers. Pure functions so they work in both server and client components. */
import { SALON } from "@/config/salon";

export interface CalendarEvent {
  bookingId: string;
  services: string[];
  date: string; // YYYY-MM-DD (salon local time, IST)
  time: string; // HH:mm
  endTime: string; // HH:mm
}

/** "2026-12-06" + "09:00" in IST (+05:30) -> "20261206T033000Z" */
function toUtcStamp(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, hh, mm) - (5 * 60 + 30) * 60_000);
  return utc.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function details(e: CalendarEvent): string {
  return `Booking ID: ${e.bookingId}\nServices: ${e.services.join(", ")}\nPay at salon (cash or UPI).\nCall: ${SALON.phoneDisplay}`;
}

export function googleCalendarUrl(e: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${SALON.name} appointment`,
    dates: `${toUtcStamp(e.date, e.time)}/${toUtcStamp(e.date, e.endTime)}`,
    details: details(e),
    location: SALON.address,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcs(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

export function buildIcs(e: CalendarEvent): string {
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Laxmi Hair Art Salon//Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.bookingId}@laxmi-hair-art-salon`,
    `DTSTAMP:${now}`,
    `DTSTART:${toUtcStamp(e.date, e.time)}`,
    `DTEND:${toUtcStamp(e.date, e.endTime)}`,
    `SUMMARY:${escapeIcs(`${SALON.name} appointment`)}`,
    `DESCRIPTION:${escapeIcs(details(e))}`,
    `LOCATION:${escapeIcs(SALON.address)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT60M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Haircut appointment in 1 hour",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
