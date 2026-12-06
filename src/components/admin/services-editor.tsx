"use client";

import { useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, EyeOffIcon, PlusIcon, StarIcon, Trash2Icon } from "lucide-react";
import { saveServicesAction } from "@/app/admin/actions";
import { Field, SaveBar, SwitchRow, useSavable } from "@/components/admin/form-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORY_LABEL } from "@/lib/format";
import type { Service, ServiceCategory, ServiceImageKey } from "@/lib/types";

interface Draft {
  id: string;
  name: string;
  price: string;
  priceFrom: boolean;
  durationMin: string;
  category: ServiceCategory;
  image: ServiceImageKey;
  description: string;
  includes: string;
  popular: boolean;
  active: boolean;
  isNew?: boolean;
}

const IMAGES: { value: ServiceImageKey; label: string }[] = [
  { value: "haircut", label: "Haircut photo" },
  { value: "beard-shave", label: "Beard / shave photo" },
  { value: "head-massage", label: "Head massage photo" },
  { value: "hair-spa", label: "Hair spa photo" },
  { value: "facial", label: "Facial photo" },
  { value: "hair-color", label: "Hair colour photo" },
];

const toDraft = (s: Service): Draft => ({
  id: s.id,
  name: s.name,
  price: String(s.price),
  priceFrom: Boolean(s.priceFrom),
  durationMin: String(s.durationMin),
  category: s.category,
  image: s.image,
  description: s.description,
  includes: s.includes.join("\n"),
  popular: Boolean(s.popular),
  active: s.active,
});

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

function toPayload(d: Draft, i: number) {
  return {
    id: d.id,
    name: d.name.trim(),
    price: Number(d.price),
    priceFrom: d.priceFrom,
    durationMin: Number(d.durationMin),
    category: d.category,
    image: d.image,
    description: d.description.trim(),
    includes: d.includes
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean),
    popular: d.popular,
    active: d.active,
    sort: (i + 1) * 10,
  };
}

export function ServicesEditor({ initial }: { initial: Service[] }) {
  const { value: list, setValue: setList, dirty, pending, submit } = useSavable<Draft[]>(initial.map(toDraft), (v) => saveServicesAction(v.map(toPayload)));
  const [open, setOpen] = useState<string | null>(null);

  const patch = (id: string, p: Partial<Draft>) => setList((l) => l.map((d) => (d.id === id ? { ...d, ...p } : d)));
  const move = (i: number, dir: -1 | 1) =>
    setList((l) => {
      const j = i + dir;
      if (j < 0 || j >= l.length) return l;
      const copy = [...l];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  const add = () => {
    const id = `service-${Date.now().toString(36)}`;
    setList((l) => [...l, { id, name: "", price: "100", priceFrom: false, durationMin: "30", category: "hair", image: "haircut", description: "", includes: "", popular: false, active: true, isNew: true }]);
    setOpen(id);
  };

  return (
    <>
      <ul className="space-y-3">
        {list.map((d, i) => {
          const expanded = open === d.id;
          return (
            <li key={d.id} className="card-surface overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 p-4">
                <div className="flex flex-col">
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${d.name || "service"} up`}>
                    <ArrowUpIcon />
                  </Button>
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label={`Move ${d.name || "service"} down`}>
                    <ArrowDownIcon />
                  </Button>
                </div>
                <button type="button" onClick={() => setOpen(expanded ? null : d.id)} aria-expanded={expanded} className="min-w-0 flex-1 text-left">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{d.name || "New service"}</span>
                    {d.popular && (
                      <Badge variant="secondary">
                        <StarIcon /> Popular
                      </Badge>
                    )}
                    {!d.active && (
                      <Badge variant="outline">
                        <EyeOffIcon /> Hidden
                      </Badge>
                    )}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {CATEGORY_LABEL[d.category]} · {d.priceFrom ? "from " : ""}₹{d.price || 0} · {d.durationMin || 0} min
                  </span>
                </button>
                <Button type="button" variant="outline" size="sm" onClick={() => setOpen(expanded ? null : d.id)}>
                  {expanded ? "Close" : "Edit"}
                </Button>
              </div>

              {expanded && (
                <div className="border-hairline grid gap-4 border-t p-4 sm:grid-cols-2">
                  <Field label="Service name" className="sm:col-span-2">
                    {(id) => (
                      <Input id={id} value={d.name} maxLength={60} onChange={(e) => patch(d.id, { name: e.target.value })} />
                    )}
                  </Field>
                  <Field label="Price (₹)">{(id) => <Input id={id} inputMode="numeric" value={d.price} onChange={(e) => patch(d.id, { price: e.target.value.replace(/\D/g, "").slice(0, 6) })} />}</Field>
                  <Field label="Duration (minutes)" hint="Multiples of 5. Used to block the barber's time.">
                    {(id) => <Input id={id} inputMode="numeric" value={d.durationMin} onChange={(e) => patch(d.id, { durationMin: e.target.value.replace(/\D/g, "").slice(0, 3) })} />}
                  </Field>
                  <Field label="Category">
                    {(id) => (
                      <Select value={d.category} onValueChange={(v) => patch(d.id, { category: v as ServiceCategory })}>
                        <SelectTrigger id={id} className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(CATEGORY_LABEL) as ServiceCategory[]).map((c) => (
                            <SelectItem key={c} value={c}>
                              {CATEGORY_LABEL[c]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </Field>
                  <Field label="Photo shown on the website">
                    {(id) => (
                      <Select value={d.image} onValueChange={(v) => patch(d.id, { image: v as ServiceImageKey })}>
                        <SelectTrigger id={id} className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {IMAGES.map((im) => (
                            <SelectItem key={im.value} value={im.value}>
                              {im.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </Field>
                  <Field label="Short description" className="sm:col-span-2">
                    {(id) => <Textarea id={id} rows={2} maxLength={300} value={d.description} onChange={(e) => patch(d.id, { description: e.target.value })} />}
                  </Field>
                  <Field label="What's included (one per line)" className="sm:col-span-2">
                    {(id) => <Textarea id={id} rows={3} value={d.includes} onChange={(e) => patch(d.id, { includes: e.target.value })} />}
                  </Field>
                  <div className="space-y-2 sm:col-span-2">
                    <SwitchRow label='Show as "Starting at" price' hint="Use for services whose final price depends on the work, like hair colour.">
                      <Switch checked={d.priceFrom} onCheckedChange={(c) => patch(d.id, { priceFrom: c })} aria-label="Starting price" />
                    </SwitchRow>
                    <SwitchRow label="Popular" hint="Featured on the home page.">
                      <Switch checked={d.popular} onCheckedChange={(c) => patch(d.id, { popular: c })} aria-label="Popular" />
                    </SwitchRow>
                    <SwitchRow label="Available for booking" hint="Turn off to hide it from the website without deleting it.">
                      <Switch checked={d.active} onCheckedChange={(c) => patch(d.id, { active: c })} aria-label="Active" />
                    </SwitchRow>
                  </div>
                  {d.isNew && (
                    <div className="sm:col-span-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() => {
                          setList((l) => l.filter((x) => x.id !== d.id));
                          setOpen(null);
                        }}
                      >
                        <Trash2Icon /> Remove this new service
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Button type="button" variant="outline" size="lg" className="mt-4 w-full border-dashed" onClick={add}>
        <PlusIcon aria-hidden /> Add a service
      </Button>
      <p className="text-muted-foreground mt-3 text-xs">Existing services can be hidden instead of deleted, so old bookings keep their history. Changes appear on the website within a minute or two.</p>

      <SaveBar dirty={dirty} pending={pending} onSave={() => submit(withFinalIds)} />
    </>
  );
}

/** brand-new services get a clean, readable id derived from their name */
function withFinalIds(list: Draft[]): Draft[] {
  const used = new Set(list.filter((x) => !x.isNew).map((x) => x.id));
  return list.map((x) => {
    if (!x.isNew) return x;
    const base = slugify(x.name) || x.id;
    let id = base;
    let n = 2;
    while (used.has(id)) id = `${base}-${n++}`;
    used.add(id);
    return { ...x, id, isNew: false };
  });
}
