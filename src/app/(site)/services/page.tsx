import type { Metadata } from "next";
import { BreadcrumbJsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { CalendarCheckIcon } from "lucide-react";
import { SectionHeading } from "@/components/site/sections";
import { ServicesBrowser } from "@/components/site/services-browser";
import { Button } from "@/components/ui/button";
import { SALON } from "@/config/salon";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = pageMetadata({
  title: `Haircut, Beard & Spa Prices in ${SALON.city}`,
  description: `Prices for haircut, beard styling, shave, head massage, hair spa, facial and hair colour at ${SALON.name}, ${SALON.city}. Pick services and book online.`,
  path: "/services",
});

export default async function ServicesPage() {
  const settings = await getSettings();
  const services = settings.services.filter((s) => s.active);
  return (
    <section className="section-y">
      <BreadcrumbJsonLd trail={[{ name: "Services", path: "/services" }]} />
      <div className="container-x">
        <SectionHeading as="h1" eyebrow="Services & pricing" title="Everything you need, one chair" intro="Select one service or combine several when you book - the total and the time needed are worked out for you." />
        <ServicesBrowser services={services} />
        <div className="card-surface mt-12 flex flex-col items-center gap-4 p-8 text-center">
          <p className="display text-2xl">Not sure what to pick?</p>
          <p className="text-muted-foreground max-w-md text-sm">Tell the barber what you have in mind when you arrive - or message us on WhatsApp and we&apos;ll help you choose.</p>
          <Button asChild size="lg">
            <Link href="/book">
              <CalendarCheckIcon aria-hidden /> Book Appointment
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
