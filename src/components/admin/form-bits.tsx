"use client";

import { useId, useState, useTransition } from "react";
import { Loader2Icon, SaveIcon } from "lucide-react";
import { toast } from "sonner";
import type { ActionResult } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: (id: string) => React.ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id} className="mb-1.5">
        {label}
      </Label>
      {children(id)}
      {hint && <p className="text-muted-foreground mt-1.5 text-xs">{hint}</p>}
    </div>
  );
}

export function SwitchRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/**
 * Tracks "unsaved changes" by comparing JSON snapshots and wraps a server action with
 * pending state and toast feedback.
 */
export function useSavable<T>(initial: T, save: (value: T) => Promise<ActionResult>) {
  const [value, setValue] = useState<T>(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(value) !== saved;

  /** `normalise` lets a form tidy its state (e.g. final ids) and have exactly that saved. */
  const submit = (normalise?: (v: T) => T) =>
    start(async () => {
      const next = normalise ? normalise(value) : value;
      if (normalise) setValue(next);
      const res = await save(next);
      if (res.ok) {
        toast.success(res.message);
        setSaved(JSON.stringify(next));
      } else {
        toast.error(res.error, { duration: 7000 });
      }
    });

  return { value, setValue, dirty, pending, submit };
}

export function SaveBar({ dirty, pending, onSave, label = "Save changes" }: { dirty: boolean; pending: boolean; onSave: () => void; label?: string }) {
  return (
    <div className={cn("bg-background/95 border-hairline sticky bottom-0 z-20 -mx-4 mt-8 flex items-center justify-between gap-3 border-t px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8")}>
      <p className="text-muted-foreground text-sm" role="status">
        {dirty ? "You have unsaved changes." : "All changes saved."}
      </p>
      <Button onClick={onSave} disabled={!dirty || pending} size="lg">
        {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : <SaveIcon aria-hidden />} {label}
      </Button>
    </div>
  );
}
