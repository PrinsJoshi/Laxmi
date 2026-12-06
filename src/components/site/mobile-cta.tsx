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
    <div className="bg-background/95 border-hairline pb-safe fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-md lg:hidden">
      <div className="container-x flex items-center gap-2 py-2.5">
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
      className="shadow-lift fixed right-6 bottom-6 z-30 hidden size-14 items-center justify-center rounded-full bg-[#1f7a4d] text-white transition-transform hover:scale-105 lg:flex"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
