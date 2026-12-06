/**
 * Public business information used across the website (header, footer, contact page,
 * SEO, structured data). Safe to import from client and server code - no secrets here.
 *
 * Fill in `address`/`mapsUrl` as soon as you have the exact shop address - the contact page
 * and Google Maps embed use them.
 */
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const SALON = {
  name: "Laxmi Hair Art Salon",
  shortName: "Laxmi",
  tagline: "New Hair, New Look, New Confidence!",
  description:
    "Laxmi Hair Art Salon in Ajmer, Rajasthan - haircut, beard styling, hair spa, facial and hair colour by professional barbers. Book your appointment online.",
  siteUrl,

  city: "Ajmer",
  region: "Rajasthan",
  country: "IN",
  /** TODO(owner): replace with the full street address once available */
  address: process.env.NEXT_PUBLIC_SALON_ADDRESS || "Ajmer, Rajasthan, India",
  /** false while the placeholder above is in use - structured data then omits the street address instead of faking one */
  addressIsExact: Boolean(process.env.NEXT_PUBLIC_SALON_ADDRESS),

  /** Optional, improves Google local results. Leave empty until you know the real values - never guess. */
  postalCode: process.env.NEXT_PUBLIC_SALON_POSTAL_CODE || "",
  /** latitude/longitude of the shop (right-click the pin in Google Maps -> first line of the menu) */
  geo:
    process.env.NEXT_PUBLIC_SALON_LAT && process.env.NEXT_PUBLIC_SALON_LNG
      ? { lat: Number(process.env.NEXT_PUBLIC_SALON_LAT), lng: Number(process.env.NEXT_PUBLIC_SALON_LNG) }
      : null,
  /** Public profile links (Google Business Profile, Instagram, Facebook...), comma separated. */
  sameAs: (process.env.NEXT_PUBLIC_SOCIAL_LINKS || "")
    .split(",")
    .map((u) => u.trim())
    .filter((u) => /^https:\/\//.test(u)),

  phoneDisplay: "+91 77377 57026",
  phoneE164: "+917737757026",
  /** wa.me format: country code + number, no plus/spaces */
  whatsapp: "917737757026",

  /**
   * Google Maps. `mapsQuery` is used for the embedded map and works without an API key.
   * Set NEXT_PUBLIC_MAPS_URL to the "Share -> Copy link" URL of the shop's Google Maps listing
   * for the "Get directions" button.
   */
  mapsQuery: process.env.NEXT_PUBLIC_MAPS_QUERY || "Laxmi Hair Art Salon, Ajmer, Rajasthan",
  mapsUrl:
    process.env.NEXT_PUBLIC_MAPS_URL ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Laxmi Hair Art Salon, Ajmer, Rajasthan")}`,

  /** payments are collected at the salon; online payment can be added later */
  payment: "Pay at salon - Cash or UPI",
} as const;

export function whatsappLink(message?: string): string {
  const base = `https://wa.me/${SALON.whatsapp}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/book", label: "Book" },
  { href: "/track", label: "Track Booking" },
  { href: "/contact", label: "Contact" },
] as const;
