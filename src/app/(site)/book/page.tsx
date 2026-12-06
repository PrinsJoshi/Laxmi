import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { Skeleton } from "@/components/ui/skeleton";
import { SALON } from "@/config/salon";
import { pageMetadata } from "@/lib/seo";
import { getSettings, toPublicSettings } from "@/lib/settings";

export const metadata: Metadata = pageMetadata({
  title: `Book a Haircut Online in ${SALON.city}`,
  description: `Book your haircut, beard trim, hair spa or facial at ${SALON.name}, ${SALON.city} in a minute. No login needed - choose a time and pay at the salon.`,
  path: "/book",
});

function WizardSkeleton() {
  return (
    <div className="container-x py-12">
      <div className="mx-auto max-w-3xl space-y-4">
        {/* The wizard reads the URL on the client, so this server HTML is what search engines and link previews see first.
            It is replaced (not duplicated) by the wizard's own heading as soon as the page loads. */}
        <h1 className="sr-only">Book a haircut online in {SALON.city}</h1>
        <p className="sr-only">
          Book haircut, beard, hair spa, facial or hair colour at {SALON.name}, {SALON.city}. No login needed - choose your services, pick a
          time and pay at the salon. Closed every Tuesday.
        </p>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    </div>
  );
}

export default async function BookPage() {
  const settings = toPublicSettings(await getSettings());
  return (
    <Suspense fallback={<WizardSkeleton />}>
      <BookingWizard settings={settings} />
    </Suspense>
  );
}
