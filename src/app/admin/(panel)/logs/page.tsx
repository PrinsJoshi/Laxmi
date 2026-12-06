import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { RetryAllButton, RetryButton } from "@/components/admin/retry-button";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { MAX_ATTEMPTS } from "@/lib/notifications/dispatch";
import { getStore } from "@/lib/storage";
import type { NotificationLog, NotifyStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Notification logs" };

const TONE: Record<NotifyStatus, string> = {
  Sent: "bg-success/15 text-success",
  Delivered: "bg-success/15 text-success",
  Read: "bg-info/15 text-info",
  Failed: "bg-destructive/12 text-destructive",
  Pending: "bg-warning/15 text-warning",
  Skipped: "bg-muted text-muted-foreground",
};

const KIND: Record<NotificationLog["kind"], string> = {
  owner_new_booking: "Owner alert",
  customer_update: "Customer update",
  test: "Test message",
};

function when(iso: string): string {
  // stored as IST ISO strings: 2026-12-05T18:14:00+05:30
  return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)} ${iso.slice(11, 16)}` : "-";
}

export default async function AdminLogsPage({ searchParams }: PageProps<"/admin/logs">) {
  await requireAdmin();
  const sp = await searchParams;
  const failedOnly = sp.filter === "failed";
  const all = await getStore().listLogs(200);
  const logs = (failedOnly ? all.filter((l) => l.status === "Failed" || l.status === "Pending") : all).slice(0, 100);
  const failed = all.filter((l) => l.status === "Failed").length;

  return (
    <>
      <PageHeader
        title="Notification logs"
        description="Every WhatsApp message the system tried to send. Failed messages are retried automatically; you can also retry by hand. Bookings are never lost when a message fails."
        actions={<RetryAllButton />}
      />
      <div className="mb-5 flex gap-2">
        <Button asChild variant={failedOnly ? "outline" : "default"} size="sm">
          <Link href="/admin/logs">All ({all.length})</Link>
        </Button>
        <Button asChild variant={failedOnly ? "default" : "outline"} size="sm">
          <Link href="/admin/logs?filter=failed">Needs attention ({failed})</Link>
        </Button>
      </div>

      {logs.length === 0 ? (
        <div className="card-surface text-muted-foreground p-10 text-center text-sm">{failedOnly ? "Nothing needs attention." : "No notifications yet."}</div>
      ) : (
        <ul className="space-y-3">
          {logs.map((l) => {
            const canRetry = l.status === "Failed" || l.status === "Skipped" || l.status === "Pending";
            return (
              <li key={l.id} className="card-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {KIND[l.kind]}
                      {l.kind === "customer_update" && l.event ? <span className="text-muted-foreground font-normal"> - {l.event}</span> : null}
                    </p>
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      <span className="font-mono">{l.bookingId}</span> · to {l.to || "-"} · {when(l.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", TONE[l.status])}>{l.status}</span>
                    {canRetry && l.kind !== "test" && <RetryButton logId={l.id} />}
                  </div>
                </div>
                {(l.error || l.attempts > 0) && (
                  <p className="text-muted-foreground mt-2 text-xs">
                    {l.attempts > 0 && (
                      <span>
                        Attempt {Math.min(l.attempts, MAX_ATTEMPTS)}/{MAX_ATTEMPTS}
                        {l.status === "Failed" && l.retryable && l.nextRetryAt && l.attempts < MAX_ATTEMPTS ? ` · next try ${when(l.nextRetryAt)}` : ""}
                        {l.error ? " · " : ""}
                      </span>
                    )}
                    {l.error && <span className={l.status === "Failed" ? "text-destructive" : ""}>{l.error}</span>}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
