"use client";

import { PlusIcon } from "lucide-react";
import { saveStaffAction } from "@/app/admin/actions";
import { Field, SaveBar, SwitchRow, useSavable } from "@/components/admin/form-bits";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { WEEKDAYS_SHORT } from "@/lib/time";
import type { Barber } from "@/lib/types";

const WEEK_ORDER = [1, 3, 4, 5, 6, 0]; // Tuesday is the salon's weekly holiday, so it is not offered

export function StaffEditor({ initial }: { initial: Barber[] }) {
  const { value: staff, setValue: setStaff, dirty, pending, submit } = useSavable<Barber[]>(initial, (v) => saveStaffAction(v.map((b) => ({ ...b, name: b.name.trim() }))));
  const patch = (id: string, p: Partial<Barber>) => setStaff((l) => l.map((b) => (b.id === id ? { ...b, ...p } : b)));
  const activeCount = staff.filter((b) => b.active).length;

  return (
    <>
      <div className="bg-muted/60 mb-5 rounded-xl p-4 text-sm">
        <strong>{activeCount}</strong> active barber{activeCount === 1 ? "" : "s"} - this is how many customers can be served at the same time. Each booking is assigned to a free barber automatically.
      </div>
      <ul className="space-y-3">
        {staff.map((b) => (
          <li key={b.id} className="card-surface space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-end gap-4">
              <Field label="Barber name" className="min-w-[12rem] flex-1">
                {(id) => <Input id={id} value={b.name} maxLength={40} onChange={(e) => patch(b.id, { name: e.target.value })} />}
              </Field>
              <SwitchRow label="Working">
                <Switch checked={b.active} onCheckedChange={(c) => patch(b.id, { active: c })} aria-label={`${b.name} is working`} />
              </SwitchRow>
            </div>
            <fieldset disabled={!b.active} className="disabled:opacity-50">
              <legend className="mb-2 text-sm font-medium">Weekly day off</legend>
              <div className="flex flex-wrap gap-2">
                {WEEK_ORDER.map((d) => {
                  const off = b.offDays.includes(d);
                  return (
                    <label key={d} className={`flex h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm ${off ? "border-copper bg-copper/10" : "bg-card"}`}>
                      <Checkbox checked={off} onCheckedChange={(c) => patch(b.id, { offDays: c === true ? [...b.offDays, d] : b.offDays.filter((x) => x !== d) })} />
                      {WEEKDAYS_SHORT[d]}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="mt-4 w-full border-dashed"
        onClick={() => setStaff((l) => [...l, { id: `barber-${Date.now().toString(36)}`, name: `Barber ${l.length + 1}`, active: true, offDays: [] }])}
      >
        <PlusIcon aria-hidden /> Add a barber
      </Button>
      <SaveBar dirty={dirty} pending={pending} onSave={() => submit()} />
    </>
  );
}
