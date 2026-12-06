import { WEEKLY_HOLIDAY } from "@/config/defaults";
import { addDays, formatTime12, toMinutes, WEEKDAYS_LONG, WEEKDAYS_SHORT, weekdayOf, type IstNow } from "@/lib/time";
import type { DayHours, Holiday } from "@/lib/types";

const hoursOn = (date: string, hours: DayHours[], holidays: Holiday[]): DayHours | null => {
  const wd = weekdayOf(date);
  if (wd === WEEKDAY_CLOSED) return null;
  if (holidays.some((h) => h.date === date)) return null;
  const h = hours[wd];
  return !h || h.closed ? null : h;
};
const WEEKDAY_CLOSED = WEEKLY_HOLIDAY;

export interface OpenStatus {
  open: boolean;
  /** short headline, e.g. "Open now" */
  label: string;
  /** supporting line, e.g. "Closes at 10:00 PM" */
  detail: string;
}

/** Live "open now / closed" status in salon time. */
export function openStatus(hours: DayHours[], holidays: Holiday[], now: IstNow): OpenStatus {
  const today = hoursOn(now.date, hours, holidays);
  if (today) {
    const open = toMinutes(today.open);
    const close = toMinutes(today.close);
    if (now.minutes >= open && now.minutes < close) {
      return { open: true, label: "Open now", detail: `Closes at ${formatTime12(today.close)}` };
    }
    if (now.minutes < open) {
      return { open: false, label: "Closed now", detail: `Opens today at ${formatTime12(today.open)}` };
    }
  }
  // find the next opening
  for (let i = 1; i <= 8; i++) {
    const d = addDays(now.date, i);
    const h = hoursOn(d, hours, holidays);
    if (h) {
      const when = i === 1 ? "tomorrow" : WEEKDAYS_LONG[weekdayOf(d)];
      return {
        open: false,
        label: today === null ? (weekdayOf(now.date) === WEEKLY_HOLIDAY ? "Closed today (Tuesday)" : "Closed today") : "Closed now",
        detail: `Opens ${when} at ${formatTime12(h.open)}`,
      };
    }
  }
  return { open: false, label: "Closed", detail: "" };
}

export interface HoursRow {
  label: string;
  value: string;
  closed: boolean;
  /** weekday indexes covered by the row */
  days: number[];
}

/** Monday-first, consecutive days with identical hours are merged: "Wed - Sun". */
export function summarizeHours(hours: DayHours[]): HoursRow[] {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const text = (wd: number) => {
    const h = hours[wd];
    return wd === WEEKLY_HOLIDAY || !h || h.closed ? "Closed" : `${formatTime12(h.open)} - ${formatTime12(h.close)}`;
  };
  const rows: HoursRow[] = [];
  for (const wd of order) {
    const v = text(wd);
    const last = rows.at(-1);
    if (last && last.value === v) {
      last.days.push(wd);
    } else {
      rows.push({ label: "", value: v, closed: v === "Closed", days: [wd] });
    }
  }
  for (const r of rows) {
    r.label = r.days.length === 1 ? WEEKDAYS_LONG[r.days[0]] : `${WEEKDAYS_SHORT[r.days[0]]} - ${WEEKDAYS_SHORT[r.days.at(-1) as number]}`;
  }
  return rows;
}

/** One-liner for footer/meta: "Open 9:00 AM - 10:00 PM, closed on Tuesdays" */
export function hoursOneLiner(hours: DayHours[]): string {
  const open = hours.filter((h, i) => i !== WEEKLY_HOLIDAY && !h.closed);
  if (!open.length) return "Closed";
  const first = open[0];
  const same = open.every((h) => h.open === first.open && h.close === first.close);
  const range = same ? `${formatTime12(first.open)} - ${formatTime12(first.close)}` : "see opening hours";
  return `Open ${range}, closed on Tuesdays`;
}
