"use client";

import { Loader2Icon, RotateCcwIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { retryAllNotificationsAction, retryNotificationAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

export function RetryButton({ logId }: { logId: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await retryNotificationAction(logId);
          if (res.ok) toast.success(res.message);
          else toast.error(res.error, { duration: 8000 });
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : <RotateCcwIcon aria-hidden />} Retry
    </Button>
  );
}

export function RetryAllButton() {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await retryAllNotificationsAction();
          if (res.ok) toast.success(res.message);
          else toast.error(res.error);
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : <RotateCcwIcon aria-hidden />} Retry all due
    </Button>
  );
}
