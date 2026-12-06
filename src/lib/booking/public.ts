import { WEEKLY_HOLIDAY } from "@/config/defaults";
import { addDays, diffDays, weekdayOf, type IstNow } from "@/lib/time";
import type { DayHours, Holiday } from "@/lib/types";

/** Browser-safe day rules (the server re-checks everything, this only drives the date picker). */
export interface PublicDay {
  date: string;
  closed: boolean;
  reason?: string;
}

export function publicDays(now: IstNow, maxAdvanceDays: number, hours: DayHours[], holidays: Holiday[]): PublicDay[] {
  const out: PublicDay[] = [];
  for (let i = 0; i <= maxAdvanceDays; i++) {
    const date = addDays(now.date, i);
    const wd = weekdayOf(date);
    const holiday = holidays.find((h) => h.date === date);
    if (wd === WEEKLY_HOLIDAY) out.push({ date, closed: true, reason: "Closed" });
    else if (holiday) out.push({ date, closed: true, reason: holiday.reason || "Holiday" });
    else if (!hours[wd] || hours[wd].closed) out.push({ date, closed: true, reason: "Closed" });
    else out.push({ date, closed: false });
  }
  return out;
}

export { diffDays };
