import { WEEKLY_HOLIDAY } from "@/config/defaults";
import { SALON } from "@/config/salon";
import { CATEGORY_LABEL, serviceShareImage } from "@/lib/format";
import type { SalonSettings, Service } from "@/lib/types";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const site = SALON.siteUrl.replace(/\/$/, "");
const SALON_ID = `${site}/#salon`;

/** JSON-LD must never be able to close the script tag, so "<" is escaped. */
function LdScript({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** "Starting" prices are expressed as a minimum so Google does not read them as a fixed price. */
function offerPrice(s: Pick<Service, "price" | "priceFrom">) {
  return s.priceFrom
    ? { priceSpecification: { "@type": "PriceSpecification", minPrice: s.price, priceCurrency: "INR" } }
    : { price: s.price, priceCurrency: "INR" };
}

/** schema.org HairSalon / BarberShop for Google local results (home page). */
export function LocalBusinessJsonLd({ settings }: { settings: SalonSettings }) {
  const active = settings.services.filter((s) => s.active);
  const prices = active.map((s) => s.price);

  // one entry per distinct opening window ("Mon, Wed-Sun 09:00-22:00")
  const windows = new Map<string, { opens: string; closes: string; days: string[] }>();
  settings.hours.forEach((h, i) => {
    if (h.closed || i === WEEKLY_HOLIDAY) return;
    const key = `${h.open}-${h.close}`;
    const w = windows.get(key) ?? { opens: h.open, closes: h.close, days: [] };
    w.days.push(DAY_NAMES[i]);
    windows.set(key, w);
  });

  const data = {
    "@context": "https://schema.org",
    "@type": ["HairSalon", "BarberShop"],
    "@id": SALON_ID,
    name: SALON.name,
    alternateName: "Laxmi Hair Art",
    slogan: SALON.tagline,
    url: site,
    image: [`${site}/images/og/default.png`],
    logo: `${site}/icon.png`,
    description: SALON.description,
    telephone: SALON.phoneE164,
    inLanguage: "en-IN",
    priceRange: prices.length ? `₹${Math.min(...prices)} - ₹${Math.max(...prices)}` : "₹₹",
    currenciesAccepted: "INR",
    paymentAccepted: "Cash, UPI",
    address: {
      "@type": "PostalAddress",
      ...(SALON.addressIsExact ? { streetAddress: SALON.address } : {}),
      addressLocality: SALON.city,
      addressRegion: SALON.region,
      ...(SALON.postalCode ? { postalCode: SALON.postalCode } : {}),
      addressCountry: SALON.country,
    },
    ...(SALON.geo ? { geo: { "@type": "GeoCoordinates", latitude: SALON.geo.lat, longitude: SALON.geo.lng } } : {}),
    hasMap: SALON.mapsUrl,
    areaServed: { "@type": "City", name: SALON.city },
    ...(SALON.sameAs.length ? { sameAs: SALON.sameAs } : {}),
    openingHoursSpecification: [...windows.values()].map((w) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: w.days, opens: w.opens, closes: w.closes })),
    potentialAction: {
      "@type": "ReserveAction",
      name: "Book an appointment",
      target: { "@type": "EntryPoint", urlTemplate: `${site}/book`, inLanguage: "en-IN", actionPlatform: ["http://schema.org/DesktopWebPlatform", "http://schema.org/MobileWebPlatform"] },
      result: { "@type": "Reservation", name: "Salon appointment" },
    },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Salon services",
      itemListElement: active.map((s) => ({
        "@type": "Offer",
        ...offerPrice(s),
        url: `${site}/services/${s.id}`,
        itemOffered: { "@type": "Service", name: s.name, description: s.description },
      })),
    },
  };
  return <LdScript data={data} />;
}

export function WebSiteJsonLd() {
  return (
    <LdScript
      data={{
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": `${site}/#website`,
        url: site,
        name: SALON.name,
        inLanguage: "en-IN",
        publisher: { "@id": SALON_ID },
      }}
    />
  );
}

export function BreadcrumbJsonLd({ trail }: { trail: { name: string; path: string }[] }) {
  const items = [{ name: "Home", path: "/" }, ...trail];
  return (
    <LdScript
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${site}${it.path === "/" ? "" : it.path}` })),
      }}
    />
  );
}

/** One service page = one schema.org Service offered by the salon. */
export function ServiceJsonLd({ service }: { service: Service }) {
  return (
    <LdScript
      data={{
        "@context": "https://schema.org",
        "@type": "Service",
        "@id": `${site}/services/${service.id}#service`,
        name: `${service.name} in ${SALON.city}`,
        serviceType: CATEGORY_LABEL[service.category],
        description: service.description,
        url: `${site}/services/${service.id}`,
        image: `${site}${serviceShareImage(service)}`,
        provider: { "@id": SALON_ID },
        areaServed: { "@type": "City", name: SALON.city },
        offers: {
          "@type": "Offer",
          ...offerPrice(service),
          availability: "https://schema.org/InStock",
          url: `${site}/book?services=${service.id}`,
        },
      }}
    />
  );
}
