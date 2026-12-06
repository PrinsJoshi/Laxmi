import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheckIcon, ClockIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons";
import { HoursAndMap, SectionHeading } from "@/components/site/sections";
import { Button } from "@/components/ui/button";
import { SALON, whatsappLink } from "@/config/salon";
import { BreadcrumbJsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = pageMetadata({
  title: `Contact & Location - Salon in ${SALON.city}`,
  description: `Call ${SALON.phoneDisplay}, WhatsApp or visit ${SALON.name} in ${SALON.city}, ${SALON.region}. Opening hours (closed Tuesdays), address, map and directions.`,
  path: "/contact",
});

export default async function ContactPage() {
  const settings = await getSettings();
  const cards = [
    {
      icon: PhoneIcon,
      title: "Call us",
      body: SALON.phoneDisplay,
      note: "For quick changes or cancellations",
      action: (
        <Button asChild size="lg" className="w-full">
          <a href={`tel:${SALON.phoneE164}`}>
            <PhoneIcon aria-hidden /> Call now
          </a>
        </Button>
      ),
    },
    {
      icon: WhatsAppIcon,
      title: "WhatsApp",
      body: "Chat with the salon",
      note: "We usually reply within a few minutes",
      action: (
        <Button asChild size="lg" variant="whatsapp" className="w-full">
          <a href={whatsappLink("Hi! I have a question about an appointment.")} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon className="size-4" /> Open WhatsApp
          </a>
        </Button>
      ),
    },
    {
      icon: CalendarCheckIcon,
      title: "Book online",
      body: "Pick services, date & time",
      note: "No login needed - pay at the salon",
      action: (
        <Button asChild size="lg" variant="copper" className="w-full">
          <Link href="/book">
            <CalendarCheckIcon aria-hidden /> Book appointment
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <>
      <BreadcrumbJsonLd trail={[{ name: "Contact", path: "/contact" }]} />
      <section className="section-y pb-10 sm:pb-12">
        <div className="container-x">
          <SectionHeading as="h1" eyebrow="Get in touch" title="We're easy to reach" intro={`Visit us in ${SALON.city}, call, or message on WhatsApp - whichever is easiest for you.`} />
          <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-3">
            {cards.map((c) => (
              <div key={c.title} className="card-surface flex flex-col p-6">
                <span className="bg-primary/10 text-primary dark:text-copper-text flex size-11 items-center justify-center rounded-xl">
                  <c.icon className="size-5" aria-hidden />
                </span>
                <h2 className="mt-4 font-sans text-lg font-semibold">{c.title}</h2>
                <p className="mt-1 font-medium">{c.body}</p>
                <p className="text-muted-foreground mt-1 mb-5 flex-1 text-sm">{c.note}</p>
                {c.action}
              </div>
            ))}
          </div>
          <p className="text-muted-foreground mx-auto mt-8 flex max-w-5xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
            <span className="flex items-center gap-2">
              <MapPinIcon className="text-copper size-4" aria-hidden /> {SALON.address}
            </span>
            <span className="flex items-center gap-2">
              <ClockIcon className="text-copper size-4" aria-hidden /> Closed every Tuesday
            </span>
          </p>
        </div>
      </section>
      <HoursAndMap settings={settings} />
    </>
  );
}
