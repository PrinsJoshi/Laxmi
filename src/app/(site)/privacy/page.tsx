import type { Metadata } from "next";
import Link from "next/link";
import { SALON } from "@/config/salon";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description: `How ${SALON.name} collects, uses and protects the personal information you share when you book an appointment online.`,
  path: "/privacy",
});

const UPDATED = "5 December 2026";

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="display mt-10 mb-3 text-2xl">{children}</h2>;
}

export default function PrivacyPage() {
  return (
    <article className="container-x section-y">
      <div className="mx-auto max-w-3xl [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
        <p className="eyebrow">Legal</p>
        <h1 className="display mt-2 text-4xl sm:text-5xl">Privacy Policy</h1>
        <p className="text-muted-foreground mt-3 text-sm">Last updated: {UPDATED}</p>

        <p className="mt-6 text-lg">
          {SALON.name} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is a men&apos;s salon in {SALON.city}, {SALON.region}. This page explains what personal information we collect when you use this website to book an appointment, why we collect it and what we do with it. We keep it simple and collect only what we need.
        </p>

        <H>1. What we collect</H>
        <ul>
          <li>
            <strong>Booking details:</strong> your name, 10-digit mobile number, the services you choose, the date and time, any note you type, and the booking ID we generate.
          </li>
          <li>
            <strong>Technical data:</strong> your IP address is used briefly to limit abusive or automated requests. We do not build advertising profiles.
          </li>
          <li>
            <strong>Your preference:</strong> if you switch between light and dark mode, that choice is saved in your own browser.
          </li>
        </ul>
        <p>We do not ask for payment details. You pay at the salon by cash or UPI. You do not need an account to book.</p>

        <H>2. Why we use it</H>
        <ul>
          <li>To reserve your slot, assign a barber and prevent double bookings.</li>
          <li>To tell the salon owner about your booking (by WhatsApp) so it can be confirmed.</li>
          <li>To let you look up your booking with your booking ID and mobile number.</li>
          <li>To contact you about your appointment, for example if we must reschedule.</li>
          <li>If you tick the optional consent box, to send you updates about this booking on WhatsApp. We do not send marketing messages.</li>
        </ul>

        <H>3. Who can see it</H>
        <p>Your details are visible to the salon owner and staff who manage appointments. We use the following service providers to run the website, and they process data only to provide their service:</p>
        <ul>
          <li>Google (Google Sheets) - where booking records are stored.</li>
          <li>Meta (WhatsApp Business Platform) - to deliver booking notifications by WhatsApp.</li>
          <li>Vercel - website hosting.</li>
        </ul>
        <p>We do not sell your personal information.</p>

        <H>4. How long we keep it</H>
        <p>We keep booking records only as long as needed to run the salon and handle any questions about your visit. You can ask us to delete or anonymise your record at any time.</p>

        <H>5. How we protect it</H>
        <p>Connections to this site are encrypted. Access keys for our systems are stored only on the server, never in your browser. Only authorised salon staff can open the management panel, and the booking lookup requires both your booking ID and your mobile number.</p>

        <H>6. Your choices</H>
        <p>
          You may ask to see, correct or delete the information we hold about you, or withdraw WhatsApp consent, by calling or messaging us on{" "}
          <a className="underline underline-offset-2" href={`tel:${SALON.phoneE164}`}>
            {SALON.phoneDisplay}
          </a>
          . Please quote your booking ID so we can find your record.
        </p>

        <H>7. Cookies</H>
        <p>This website does not use advertising or analytics cookies. A strictly necessary, secure cookie is used only when the salon team signs in to the management panel.</p>

        <H>8. Children</H>
        <p>Parents or guardians should make bookings for children under 18.</p>

        <H>9. Changes to this policy</H>
        <p>We may update this page from time to time. The date at the top shows when it last changed.</p>

        <H>10. Contact</H>
        <p>
          {SALON.name}, {SALON.address}. Phone / WhatsApp: {SALON.phoneDisplay}.
        </p>

        <p className="mt-10">
          <Link href="/book" className="text-primary dark:text-copper-text font-medium underline underline-offset-4">
            Book an appointment
          </Link>
        </p>
      </div>
    </article>
  );
}
