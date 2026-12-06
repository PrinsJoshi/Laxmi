import type { Metadata } from "next";
import { CheckCircle2Icon, CircleDashedIcon } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { WhatsAppForm } from "@/components/admin/whatsapp-form";
import { requireAdmin } from "@/lib/auth";
import { whatsappConfigured } from "@/lib/notifications/whatsapp";
import { getSettingsFresh } from "@/lib/settings";

export const metadata: Metadata = { title: "WhatsApp" };

export default async function AdminWhatsAppPage() {
  await requireAdmin();
  const settings = await getSettingsFresh();
  // booleans only - secret values never leave the server
  const checks = [
    { label: "Access token", ok: Boolean(process.env.WHATSAPP_ACCESS_TOKEN), env: "WHATSAPP_ACCESS_TOKEN" },
    { label: "Phone number ID", ok: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID), env: "WHATSAPP_PHONE_NUMBER_ID" },
    { label: "Webhook verify token", ok: Boolean(process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN), env: "WHATSAPP_WEBHOOK_VERIFY_TOKEN", optional: true },
    { label: "App secret (webhook signatures)", ok: Boolean(process.env.WHATSAPP_APP_SECRET), env: "WHATSAPP_APP_SECRET", optional: true },
    { label: "Retry schedule secret", ok: Boolean(process.env.CRON_SECRET), env: "CRON_SECRET", optional: true },
  ];
  const configured = whatsappConfigured();

  return (
    <>
      <PageHeader title="WhatsApp" description="Alerts to your phone for every new booking, sent securely through the WhatsApp Cloud API." />

      <section className="card-surface mb-6 p-4 sm:p-6" aria-labelledby="conn-h">
        <h2 id="conn-h" className="display text-2xl">
          Connection
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {configured ? "Credentials found on the server." : "Credentials are missing. Set the variables below in your hosting dashboard (never in the website code) and redeploy."}
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {checks.map((c) => (
            <li key={c.env} className="bg-muted/50 flex items-center gap-3 rounded-xl px-4 py-3 text-sm">
              {c.ok ? <CheckCircle2Icon className="text-success size-5 shrink-0" aria-hidden /> : <CircleDashedIcon className="text-muted-foreground size-5 shrink-0" aria-hidden />}
              <span className="min-w-0">
                <span className="block font-medium">
                  {c.label}
                  {c.optional && <span className="text-muted-foreground font-normal"> (recommended)</span>}
                </span>
                <span className="text-muted-foreground block font-mono text-xs">{c.env}</span>
              </span>
              <span className="ml-auto text-xs font-medium">{c.ok ? "Set" : "Not set"}</span>
            </li>
          ))}
        </ul>
      </section>

      <WhatsAppForm initial={settings.whatsapp} configured={configured} />
    </>
  );
}
