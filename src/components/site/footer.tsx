import Link from "next/link";
import { cacheLife } from "next/cache";
import { MapPinIcon, PhoneIcon } from "lucide-react";
import { NAV_LINKS, SALON, whatsappLink } from "@/config/salon";
import { WhatsAppIcon } from "@/components/icons";
import { LogoFull } from "@/components/site/logo";
import { summarizeHours } from "@/lib/hours";
import { getSettings } from "@/lib/settings";

async function CurrentYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export async function SiteFooter() {
  const settings = await getSettings();
  const rows = summarizeHours(settings.hours);
  return (
    <footer className="bg-surface-2 border-hairline mt-auto border-t pb-24 lg:pb-0">
      <div className="container-x grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr] lg:py-16">
        <div className="space-y-4">
          <LogoFull width={150} />
          <p className="text-muted-foreground max-w-xs text-sm">{SALON.tagline} Professional hair styling and grooming in {SALON.city}.</p>
        </div>

        <div>
          <h2 className="eyebrow mb-4 font-sans">Visit us</h2>
          <ul className="text-foreground/85 space-y-3 text-sm">
            <li className="flex gap-2.5">
              <MapPinIcon className="text-copper mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{SALON.address}</span>
            </li>
            <li>
              <a href={`tel:${SALON.phoneE164}`} className="hover:text-primary flex items-center gap-2.5">
                <PhoneIcon className="text-copper size-4" aria-hidden /> {SALON.phoneDisplay}
              </a>
            </li>
            <li>
              <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="hover:text-primary flex items-center gap-2.5">
                <WhatsAppIcon className="text-copper size-4" /> Chat on WhatsApp
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="eyebrow mb-4 font-sans">Opening hours</h2>
          <ul className="space-y-2 text-sm">
            {rows.map((r) => (
              <li key={r.label} className="flex justify-between gap-4">
                <span className="text-muted-foreground">{r.label}</span>
                <span className={r.closed ? "text-copper-text font-medium" : "text-foreground/90"}>{r.value}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="eyebrow mb-4 font-sans">Explore</h2>
          <ul className="space-y-2.5 text-sm">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-foreground/85 hover:text-primary">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/privacy" className="text-foreground/85 hover:text-primary">
                Privacy Policy
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-hairline border-t">
        <div className="container-x text-muted-foreground flex flex-col gap-1 py-5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>© <CurrentYear /> {SALON.name}. All rights reserved.</p>
          <p>{SALON.payment}</p>
        </div>
      </div>
    </footer>
  );
}
