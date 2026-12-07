"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheckIcon, PhoneIcon } from "lucide-react";
import { SALON, whatsappLink } from "@/config/salon";
import { WhatsAppIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

const HIDDEN_ON = ["/book", "/booking"];

/** Sticky bottom bar on phones: always one tap from booking, calling or WhatsApp. */
export function MobileCta() {
  const pathname = usePathname();
  if (HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return (
    <div className="fixed inset-x-3 z-30 lg:hidden" style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
      <div className="glass-strong mx-auto flex max-w-md items-center gap-2 rounded-full p-1.5">
        <Button asChild variant="outline" size="icon-lg" className="shrink-0" aria-label="Call the salon">
          <a href={`tel:${SALON.phoneE164}`}>
            <PhoneIcon className="size-5" aria-hidden />
          </a>
        </Button>
        <Button asChild variant="whatsapp" size="icon-lg" className="shrink-0" aria-label="Chat on WhatsApp">
          <a href={whatsappLink("Hi! I would like to know more about your services.")} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon className="size-5" />
          </a>
        </Button>
        <Button asChild size="lg" className="h-12 flex-1 text-base">
          <Link href="/book">
            <CalendarCheckIcon aria-hidden /> Book Now
          </Link>
        </Button>
      </div>
    </div>
  );
}

/** Desktop-only floating WhatsApp button (phones already have the sticky bar). */
export function WhatsAppFab() {
  return (
    <a
      href={whatsappLink("Hi! I would like to know more about your services.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="shadow-lift fixed right-6 bottom-6 z-30 hidden size-14 items-center justify-center rounded-full bg-[#1f7a4d] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] transition-transform hover:scale-105 lg:flex"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
