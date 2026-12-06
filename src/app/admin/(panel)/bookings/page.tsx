import type { Metadata } from "next";
import Link from "next/link";
import { BookingCard } from "@/components/admin/booking-card";
import { BookingFilters } from "@/components/admin/booking-filters";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { byDateTimeAsc, byDateTimeDesc, isLive, rescheduleConfig, toAdminBooking } from "@/lib/admin-data";
import { getSettingsFresh } from "@/lib/settings";
import { getStore } from "@/lib/storage";
import { nowIST } from "@/lib/time";
import type { BookingRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Bookings" };

const TABS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "today", label: "Today" },
  { key: "Pending", label: "Pending" },
  { key: "Confirmed", label: "Confirmed" },
  { key: "Completed", label: "Completed" },
  { key: "Cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
] as const;

type TabKey = (typeof TABS)[number]["key"];
const PAGE = 40;

function first(v: string | string[] | undefined): string {
  return typeof v === "string" ? v : "";
}

function matches(b: BookingRecord, tab: TabKey, today: string): boolean {
  switch (tab) {
    case "upcoming":
      return isLive(b) && b.date >= today;
    case "today":
      return b.date === today && b.status !== "Rejected";
    case "Cancelled":
      return b.status === "Cancelled" || b.status === "Rejected";
    case "all":
      return true;
    default:
      return b.status === tab;
  }
}

export default async function AdminBookingsPage({ searchParams }: PageProps<"/admin/bookings">) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = (TABS.find((t) => t.key === first(sp.status))?.key ?? "upcoming") as TabKey;
  const q = first(sp.q).trim().slice(0, 60).toLowerCase();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(first(sp.date)) ? first(sp.date) : "";
  const limit = Math.min(Math.max(Number(first(sp.limit)) || PAGE, PAGE), 400);

  const [all, settings] = await Promise.all([getStore().listBookings(), getSettingsFresh()]);
  const today = nowIST().date;

  const counts = Object.fromEntries(TABS.map((t) => [t.key, all.filter((b) => matches(b, t.key, today)).length])) as Record<TabKey, number>;

  let rows = all.filter((b) => matches(b, tab, today));
  if (date) rows = rows.filter((b) => b.date === date);
  if (q) rows = rows.filter((b) => `${b.customerName} ${b.phone} ${b.bookingId} ${b.servicesText}`.toLowerCase().includes(q));
  rows.sort(tab === "upcoming" || tab === "today" || tab === "Pending" || tab === "Confirmed" ? byDateTimeAsc : byDateTimeDesc);

  const shown = rows.slice(0, limit);
  const config = rescheduleConfig(settings);
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ status: tab, ...(q ? { q } : {}), ...(date ? { date } : {}), ...extra });
    return `/admin/bookings?${p.toString()}`;
  };

  return (
    <>
      <PageHeader title="Bookings" description="Confirm, complete, cancel or move appointments." />

      <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Booking status">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/bookings?status=${t.key}`}
            role="tab"
            aria-selected={tab === t.key}
            className={cn(
              "flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
              tab === t.key ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:border-primary/40"
            )}
          >
            {t.label}
            <span className={cn("rounded-full px-1.5 text-xs", tab === t.key ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground")}>{counts[t.key]}</span>
          </Link>
        ))}
      </div>

      <BookingFilters status={tab} q={q} date={date} />

      <div className="mt-5 space-y-3" aria-live="polite">
        {shown.length === 0 ? (
          <div className="card-surface text-muted-foreground p-10 text-center text-sm">{q || date ? "No bookings match these filters." : "Nothing here yet."}</div>
        ) : (
          shown.map((b) => <BookingCard key={b.bookingId} booking={toAdminBooking(b)} config={config} today={today} />)
        )}
      </div>

      {rows.length > shown.length && (
        <div className="mt-6 text-center">
          <Button asChild variant="outline">
            <Link href={qs({ limit: String(limit + PAGE) })} scroll={false}>
              Show more ({rows.length - shown.length} left)
            </Link>
          </Button>
        </div>
      )}
    </>
  );
}
