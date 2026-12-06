"use client";

import { LockIcon, PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { saveHoursAction, saveRulesAction, type ActionResult } from "@/app/admin/actions";
import { WEEKLY_HOLIDAY } from "@/config/defaults";
import { Field, SaveBar, SwitchRow, useSavable } from "@/components/admin/form-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { formatDateLong, WEEKDAYS_LONG } from "@/lib/time";
import type { BookingRules, DayHours, Holiday } from "@/lib/types";

const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first

interface State {
  hours: DayHours[];
  holidays: Holiday[];
  rules: { slotIntervalMin: string; leadTimeMin: string; maxAdvanceDays: string; maxActivePerPhone: string; autoConfirm: boolean };
}

async function save(v: State): Promise<ActionResult> {
  const a = await saveHoursAction(v.hours, v.holidays);
  if (!a.ok) return a;
  const rules: BookingRules = {
    slotIntervalMin: Number(v.rules.slotIntervalMin),
    leadTimeMin: Number(v.rules.leadTimeMin),
    maxAdvanceDays: Number(v.rules.maxAdvanceDays),
    maxActivePerPhone: Number(v.rules.maxActivePerPhone),
    autoConfirm: v.rules.autoConfirm,
  };
  const b = await saveRulesAction(rules);
  return b.ok ? { ok: true, message: "Hours and booking rules saved." } : b;
}

export function HoursEditor({ hours, holidays, rules, today }: { hours: DayHours[]; holidays: Holiday[]; rules: BookingRules; today: string }) {
  const { value, setValue, dirty, pending, submit } = useSavable<State>(
    {
      hours,
      holidays,
      rules: {
        slotIntervalMin: String(rules.slotIntervalMin),
        leadTimeMin: String(rules.leadTimeMin),
        maxAdvanceDays: String(rules.maxAdvanceDays),
        maxActivePerPhone: String(rules.maxActivePerPhone),
        autoConfirm: rules.autoConfirm,
      },
    },
    save
  );
  const [hDate, setHDate] = useState("");
  const [hReason, setHReason] = useState("");

  const setDay = (i: number, p: Partial<DayHours>) => setValue((s) => ({ ...s, hours: s.hours.map((h, k) => (k === i ? { ...h, ...p } : h)) }));
  const setRule = <K extends keyof State["rules"]>(k: K, v: State["rules"][K]) => setValue((s) => ({ ...s, rules: { ...s.rules, [k]: v } }));
  const digits = (v: string, n: number) => v.replace(/\D/g, "").slice(0, n);

  return (
    <>
      <section className="card-surface p-4 sm:p-6" aria-labelledby="hours-h">
        <h2 id="hours-h" className="display text-2xl">
          Weekly opening hours
        </h2>
        <ul className="divide-hairline mt-4 divide-y">
          {DISPLAY_ORDER.map((i) => {
            const h = value.hours[i];
            const locked = i === WEEKLY_HOLIDAY;
            return (
              <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <span className="w-28 font-medium">{WEEKDAYS_LONG[i]}</span>
                <span className="flex items-center gap-2 text-sm">
                  <Switch checked={!h.closed && !locked} disabled={locked} onCheckedChange={(open) => setDay(i, { closed: !open })} aria-label={`${WEEKDAYS_LONG[i]} open`} />
                  {locked ? (
                    <span className="text-copper-text flex items-center gap-1.5 font-medium">
                      <LockIcon className="size-3.5" aria-hidden /> Always closed
                    </span>
                  ) : h.closed ? (
                    <span className="text-muted-foreground">Closed</span>
                  ) : (
                    <span className="text-muted-foreground">Open</span>
                  )}
                </span>
                {!h.closed && !locked && (
                  <span className="ml-auto flex items-center gap-2">
                    <Input type="time" value={h.open} onChange={(e) => setDay(i, { open: e.target.value })} className="w-32" aria-label={`${WEEKDAYS_LONG[i]} opens`} />
                    <span className="text-muted-foreground">to</span>
                    <Input type="time" value={h.close} onChange={(e) => setDay(i, { close: e.target.value })} className="w-32" aria-label={`${WEEKDAYS_LONG[i]} closes`} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card-surface mt-6 p-4 sm:p-6" aria-labelledby="hol-h">
        <h2 id="hol-h" className="display text-2xl">
          Holidays &amp; special closures
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">Customers cannot book on these dates.</p>
        {value.holidays.length > 0 && (
          <ul className="mt-4 space-y-2">
            {value.holidays.map((h) => (
              <li key={h.date} className="bg-muted/50 flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm">
                <span>
                  <strong>{formatDateLong(h.date)}</strong>
                  {h.reason && <span className="text-muted-foreground"> - {h.reason}</span>}
                </span>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${h.date}`} onClick={() => setValue((s) => ({ ...s, holidays: s.holidays.filter((x) => x.date !== h.date) }))}>
                  <XIcon />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <Field label="Date" className="w-44">
            {(id) => <Input id={id} type="date" min={today} value={hDate} onChange={(e) => setHDate(e.target.value)} />}
          </Field>
          <Field label="Reason (optional)" className="min-w-[10rem] flex-1">
            {(id) => <Input id={id} value={hReason} maxLength={60} placeholder="e.g. Diwali" onChange={(e) => setHReason(e.target.value)} />}
          </Field>
          <Button
            type="button"
            variant="outline"
            disabled={!hDate}
            onClick={() => {
              setValue((s) => ({ ...s, holidays: [...s.holidays.filter((x) => x.date !== hDate), { date: hDate, reason: hReason.trim() || undefined }].sort((a, b) => a.date.localeCompare(b.date)) }));
              setHDate("");
              setHReason("");
            }}
          >
            <PlusIcon aria-hidden /> Add
          </Button>
        </div>
      </section>

      <section className="card-surface mt-6 p-4 sm:p-6" aria-labelledby="rules-h">
        <h2 id="rules-h" className="display text-2xl">
          Booking rules
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Time between slots" hint="How often a new start time is offered.">
            {(id) => (
              <Select value={value.rules.slotIntervalMin} onValueChange={(v) => setRule("slotIntervalMin", v)}>
                <SelectTrigger id={id} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[5, 10, 15, 20, 30, 60].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      Every {n} minutes
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field label="Minimum notice (minutes)" hint="Stops last-minute bookings you cannot prepare for.">
            {(id) => <Input id={id} inputMode="numeric" value={value.rules.leadTimeMin} onChange={(e) => setRule("leadTimeMin", digits(e.target.value, 4))} />}
          </Field>
          <Field label="Book up to (days ahead)">{(id) => <Input id={id} inputMode="numeric" value={value.rules.maxAdvanceDays} onChange={(e) => setRule("maxAdvanceDays", digits(e.target.value, 3))} />}</Field>
          <Field label="Max active bookings per phone number" hint="Limits abuse from one number.">
            {(id) => <Input id={id} inputMode="numeric" value={value.rules.maxActivePerPhone} onChange={(e) => setRule("maxActivePerPhone", digits(e.target.value, 2))} />}
          </Field>
          <div className="sm:col-span-2">
            <SwitchRow label="Confirm bookings automatically" hint="Off: every booking waits for you to confirm it. On: the slot is confirmed instantly.">
              <Switch checked={value.rules.autoConfirm} onCheckedChange={(c) => setRule("autoConfirm", c)} aria-label="Auto confirm" />
            </SwitchRow>
          </div>
        </div>
      </section>

      <SaveBar dirty={dirty} pending={pending} onSave={() => submit()} />
    </>
  );
}
