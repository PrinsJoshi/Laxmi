"use client";

import { Loader2Icon, SendIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { saveWhatsAppSettingsAction, sendTestMessageAction } from "@/app/admin/actions";
import { Field, SaveBar, SwitchRow, useSavable } from "@/components/admin/form-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { WhatsAppSettings } from "@/lib/types";

export function WhatsAppForm({ initial, configured }: { initial: WhatsAppSettings; configured: boolean }) {
  const { value: v, setValue, dirty, pending, submit } = useSavable<WhatsAppSettings>(initial, saveWhatsAppSettingsAction);
  const [testing, startTest] = useTransition();
  const set = <K extends keyof WhatsAppSettings>(k: K, val: WhatsAppSettings[K]) => setValue((s) => ({ ...s, [k]: val }));

  const sendTest = () =>
    startTest(async () => {
      const res = await sendTestMessageAction();
      if (res.ok) toast.success(res.message);
      else toast.error(res.error, { duration: 9000 });
    });

  return (
    <>
      <section className="card-surface p-4 sm:p-6" aria-labelledby="owner-h">
        <h2 id="owner-h" className="display text-2xl">
          Owner alerts
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">You get a WhatsApp message on this number for every new booking.</p>
        <div className="mt-4 space-y-4">
          <Field label="Owner WhatsApp number" hint="Country code + number, no + or spaces. Example: 917737757026">
            {(id) => <Input id={id} inputMode="numeric" value={v.ownerNumber} onChange={(e) => set("ownerNumber", e.target.value.replace(/[^\d+ ]/g, "").slice(0, 16))} placeholder="917737757026" />}
          </Field>
          <SwitchRow label="Send me an alert for each new booking">
            <Switch checked={v.ownerNotifications} onCheckedChange={(c) => set("ownerNotifications", c)} aria-label="Owner notifications" />
          </SwitchRow>
          <div className="border-hairline flex flex-wrap items-center gap-3 border-t pt-4">
            <Button type="button" variant="outline" onClick={sendTest} disabled={testing || dirty || !configured} aria-busy={testing}>
              {testing ? <Loader2Icon className="animate-spin" aria-hidden /> : <SendIcon aria-hidden />} Send test message
            </Button>
            <p className="text-muted-foreground text-xs">
              {!configured ? "Add the WhatsApp access token and phone number ID in your hosting environment first." : dirty ? "Save your changes before testing." : "Sends one test alert using the live template."}
            </p>
          </div>
        </div>
      </section>

      <section className="card-surface mt-6 p-4 sm:p-6" aria-labelledby="tpl-h">
        <h2 id="tpl-h" className="display text-2xl">
          Message templates
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">WhatsApp only allows business-initiated messages that use a template approved by Meta (category: Utility). Use the exact template names from your WhatsApp Manager.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="New booking alert template">{(id) => <Input id={id} value={v.ownerTemplate} onChange={(e) => set("ownerTemplate", e.target.value.trim())} spellCheck={false} className="font-mono text-sm" />}</Field>
          <Field label="Customer update template">{(id) => <Input id={id} value={v.customerTemplate} onChange={(e) => set("customerTemplate", e.target.value.trim())} spellCheck={false} className="font-mono text-sm" />}</Field>
          <Field label="Template language code" hint="Must match the language you approved, e.g. en or en_US.">
            {(id) => <Input id={id} value={v.templateLanguage} onChange={(e) => set("templateLanguage", e.target.value.trim())} spellCheck={false} className="font-mono text-sm" />}
          </Field>
          <Field label="Sending mode" hint="Use “Template” in production. “Plain text” only works for numbers that messaged you in the last 24 hours (testing).">
            {(id) => (
              <Select value={v.mode} onValueChange={(m) => set("mode", m as WhatsAppSettings["mode"])}>
                <SelectTrigger id={id} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="template">Template (production)</SelectItem>
                  <SelectItem value="text">Plain text (testing only)</SelectItem>
                </SelectContent>
              </Select>
            )}
          </Field>
        </div>
      </section>

      <section className="card-surface mt-6 p-4 sm:p-6" aria-labelledby="cust-h">
        <h2 id="cust-h" className="display text-2xl">
          Customer updates
        </h2>
        <div className="mt-4">
          <SwitchRow label="Offer WhatsApp updates to customers" hint="Adds an opt-in checkbox to the booking form. Messages are only ever sent to customers who tick it - about confirmation, changes or cancellation. No marketing.">
            <Switch checked={v.customerNotifications} onCheckedChange={(c) => set("customerNotifications", c)} aria-label="Customer notifications" />
          </SwitchRow>
        </div>
      </section>

      <SaveBar dirty={dirty} pending={pending} onSave={() => submit()} />
    </>
  );
}
