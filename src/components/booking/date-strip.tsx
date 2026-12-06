"use client";

import { useEffect, useRef } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PublicDay } from "@/lib/booking/public";
import { WEEKDAYS_SHORT, monthShort, weekdayOf } from "@/lib/time";
import { cn } from "@/lib/utils";

interface Props {
  days: PublicDay[];
  value: string;
  today: string;
  onChange: (date: string) => void;
}

/** Horizontally scrolling date picker. Closed days (every Tuesday, holidays) are visibly disabled. */
export function DateStrip({ days, value, today, onChange }: Props) {
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = scroller.current;
    const el = box?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!box || !el) return;
    // centre the chosen date inside the strip only (scrollIntoView would also move the page)
    box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
  }, [value]);

  const scrollBy = (dir: -1 | 1) => scroller.current?.scrollBy({ left: dir * 280, behavior: "smooth" });
  const month = value ? monthShort(value) : "";

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{value ? `${month} ${value.slice(0, 4)}` : "Choose a date"}</p>
        <div className="hidden gap-1 sm:flex">
          <Button type="button" variant="outline" size="icon-sm" onClick={() => scrollBy(-1)} aria-label="Earlier dates">
            <ChevronLeftIcon />
          </Button>
          <Button type="button" variant="outline" size="icon-sm" onClick={() => scrollBy(1)} aria-label="Later dates">
            <ChevronRightIcon />
          </Button>
        </div>
      </div>
      <div ref={scroller} role="radiogroup" aria-label="Appointment date" className="no-scrollbar relative -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {days.map((d) => {
          const selected = d.date === value;
          const wd = weekdayOf(d.date);
          const day = Number(d.date.slice(8));
          return (
            <button
              key={d.date}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-disabled={d.closed}
              disabled={d.closed}
              onClick={() => onChange(d.date)}
              aria-label={`${WEEKDAYS_SHORT[wd]} ${day} ${monthShort(d.date)}${d.date === today ? ", today" : ""}${d.closed ? `, ${d.reason ?? "closed"}` : ""}`}
              className={cn(
                "relative flex h-[5.5rem] w-[4.4rem] shrink-0 snap-start flex-col items-center justify-center rounded-2xl border text-center transition-colors",
                selected
                  ? "bg-primary text-primary-foreground border-primary shadow-soft"
                  : d.closed
                    ? "border-hairline bg-muted/60 text-muted-foreground/70 cursor-not-allowed"
                    : "border-border bg-card hover:border-primary/50 hover:bg-secondary"
              )}
            >
              <span className="text-[0.7rem] font-medium tracking-wide uppercase">{d.date === today ? "Today" : WEEKDAYS_SHORT[wd]}</span>
              <span className={cn("display text-2xl leading-none", d.closed && "line-through decoration-1")}>{day}</span>
              <span className="text-[0.65rem] leading-tight">{d.closed ? (d.reason ?? "Closed") : monthShort(d.date)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
