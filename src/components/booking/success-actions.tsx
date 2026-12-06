"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarPlusIcon, CheckIcon, CopyIcon, DownloadIcon, MapPinIcon, SearchIcon } from "lucide-react";
import { toast } from "sonner";
import { WhatsAppIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SALON, whatsappLink } from "@/config/salon";
import { buildIcs, googleCalendarUrl, type CalendarEvent } from "@/lib/calendar";
import { formatDateLong, formatTime12 } from "@/lib/time";

export function SuccessActions({ event }: { event: CalendarEvent }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(event.bookingId);
      setCopied(true);
      toast.success("Booking ID copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy - please note the ID down.");
    }
  }

  function downloadIcs() {
    const blob = new Blob([buildIcs(event)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${event.bookingId}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const askSalon = whatsappLink(`Hi ${SALON.shortName}, my booking ID is ${event.bookingId} (${formatDateLong(event.date)}, ${formatTime12(event.time)}).`);

  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      <Button type="button" variant="outline" size="lg" onClick={copy}>
        {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />} {copied ? "Copied" : "Copy booking ID"}
      </Button>
      <Button asChild variant="outline" size="lg">
        <a href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer">
          <CalendarPlusIcon aria-hidden /> Add to Google Calendar
        </a>
      </Button>
      <Button type="button" variant="outline" size="lg" onClick={downloadIcs}>
        <DownloadIcon aria-hidden /> Download calendar file
      </Button>
      <Button asChild variant="outline" size="lg">
        <a href={SALON.mapsUrl} target="_blank" rel="noopener noreferrer">
          <MapPinIcon aria-hidden /> Get directions
        </a>
      </Button>
      <Button asChild variant="whatsapp" size="lg">
        <a href={askSalon} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon aria-hidden /> Message the salon
        </a>
      </Button>
      <Button asChild size="lg">
        <Link href={`/track?id=${encodeURIComponent(event.bookingId)}`}>
          <SearchIcon aria-hidden /> Track this booking
        </Link>
      </Button>
    </div>
  );
}
