import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, CalendarCheckIcon, CircleDollarSignIcon, ClockIcon, HourglassIcon, MessageCircleWarningIcon } from "lucide-react";
import { BookingCard } from "@/components/admin/booking-card";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { byDateTimeAsc, isLive, rescheduleConfig, toAdminBooking } from "@/lib/admin-data";
import { rupees } from "@/lib/format";
import { whatsappConfigured } from "@/lib/notifications/whatsapp";
import { getSettingsFresh } from "@/lib/settings";
import { getStore } from "@/lib/storage";
import { addDays, formatDateLong, nowIST } from "@/lib/time";

export const metadata: Metadata = { title: "Dashboard" };

function Stat({ label, value, hint, icon: Icon, href, tone }: { label: string; value: string; hint?: string; icon: typeof ClockIcon; href?: string; tone?: "warn" }) {
  const body = (
    <div className={`card-surface h-full p-5 transition-colors ${href ? "hover:border-primary/40" : ""} ${tone === "warn" ? "border-copper/50" : ""}`}>
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{label}</p>
        <Icon className="text-copper size-5" aria-hidden />
      </div>
      <p className="display mt-2 text-4xl leading-none">{value}</p>
      {hint && <p className="text-muted-foreground mt-2 text-xs">{hint}</p>}
    </div>
  );
  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

export default async function DashboardPage() {
  await requireAdmin();
  const store = getStore();
  const [bookings, settings, logs] = await Promise.all([store.listBookings(), getSettingsFresh(), store.listLogs(200)]);
  const today = nowIST().date;
  const weekEnd = addDays(today, 7);
  const monthStart = addDays(today, -30);

  const todays = bookings.filter((b) => b.date === today && isLive(b)).sort(byDateTimeAsc);
  const pending = bookings.filter((b) => b.status === "Pending" && b.date >= today).sort(byDateTimeAsc);
  const next7 = bookings.filter((b) => isLive(b) && b.date > today && b.date <= weekEnd).length;
  const revenue30 = bookings.filter((b) => b.status === "Completed" && b.date >= monthStart && b.date <= today).reduce((s, b) => s + b.totalAmount, 0);
  const todayValue = todays.reduce((s, b) => s + b.totalAmount, 0);
  const failedLogs = logs.filter((l) => l.status === "Failed" && l.kind !== "test").length;
  const config = rescheduleConfig(settings);
  const waReady = whatsappConfigured() && Boolean(settings.whatsapp.ownerNumber) && settings.whatsapp.ownerNotifications;

  return (
    <>
      <PageHeader title="Dashboard" description={formatDateLong(today)} actions={
        <Button asChild>
          <Link href="/admin/bookings">
            All bookings <ArrowRightIcon aria-hidden />
          </Link>
        </Button>
      } />

      {(!waReady || failedLogs > 0 || store.driver !== "sheets") && (
        <div className="mb-6 space-y-2">
          {store.driver !== "sheets" && (
            <div role="status" className="bg-warning/12 text-foreground border-warning/40 flex items-start gap-3 rounded-xl border p-3.5 text-sm">
              <AlertTriangleIcon className="text-warning mt-0.5 size-5 shrink-0" aria-hidden />
              <p>
                Bookings are saved to <strong>{store.driver === "file" ? "a local file" : "temporary memory"}</strong>, not Google Sheets. This is fine for testing, but set the Google Sheets variables before going live (see docs/SETUP.md).
              </p>
            </div>
          )}
          {!waReady && (
            <div role="status" className="bg-warning/12 border-warning/40 flex items-start gap-3 rounded-xl border p-3.5 text-sm">
              <MessageCircleWarningIcon className="text-warning mt-0.5 size-5 shrink-0" aria-hidden />
              <p>
                WhatsApp alerts are not active yet, so you will not be messaged about new bookings. <Link href="/admin/whatsapp" className="font-medium underline underline-offset-2">Finish WhatsApp setup</Link>
              </p>
            </div>
          )}
          {failedLogs > 0 && (
            <div role="status" className="bg-destructive/10 border-destructive/30 flex items-start gap-3 rounded-xl border p-3.5 text-sm">
              <AlertTriangleIcon className="text-destructive mt-0.5 size-5 shrink-0" aria-hidden />
              <p>
                {failedLogs} WhatsApp notification{failedLogs === 1 ? "" : "s"} failed. The bookings themselves are safe. <Link href="/admin/logs?filter=failed" className="font-medium underline underline-offset-2">Review and retry</Link>
              </p>
            </div>
          )}
        </div>
      )}

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Today" value={String(todays.length)} hint={todays.length ? `${rupees(todayValue)} expected` : "No appointments"} icon={CalendarCheckIcon} href="/admin/bookings?status=today" />
        <Stat label="Needs confirmation" value={String(pending.length)} hint={pending.length ? "Tap to review" : "All caught up"} icon={HourglassIcon} href="/admin/bookings?status=Pending" tone={pending.length ? "warn" : undefined} />
        <Stat label="Next 7 days" value={String(next7)} hint="Upcoming appointments" icon={ClockIcon} href="/admin/bookings?status=upcoming" />
        <Stat label="Last 30 days" value={rupees(revenue30)} hint="Completed bookings" icon={CircleDollarSignIcon} />
      </section>

      {pending.length > 0 && (
        <section className="mt-10" aria-labelledby="pending-h">
          <h2 id="pending-h" className="display mb-4 text-2xl">
            Needs your confirmation
          </h2>
          <div className="space-y-3">
            {pending.slice(0, 5).map((b) => (
              <BookingCard key={b.bookingId} booking={toAdminBooking(b)} config={config} today={today} />
            ))}
          </div>
          {pending.length > 5 && (
            <Button asChild variant="ghost" className="mt-3">
              <Link href="/admin/bookings?status=Pending">See all {pending.length} pending</Link>
            </Button>
          )}
        </section>
      )}

      <section className="mt-10" aria-labelledby="today-h">
        <h2 id="today-h" className="display mb-4 text-2xl">
          Today&apos;s schedule
        </h2>
        {todays.length === 0 ? (
          <div className="card-surface text-muted-foreground p-8 text-center text-sm">No appointments today.</div>
        ) : (
          <div className="space-y-3">
            {todays.map((b) => (
              <BookingCard key={b.bookingId} booking={toAdminBooking(b)} config={config} today={today} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
