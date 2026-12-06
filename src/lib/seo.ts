import type { Metadata } from "next";
import { SALON } from "@/config/salon";

export const DEFAULT_SHARE_IMAGE = {
  url: "/images/og/default.png",
  width: 1200,
  height: 630,
  alt: `${SALON.name}, ${SALON.city} - ${SALON.tagline}`,
};

interface PageMeta {
  /** Page title WITHOUT the site name (the root layout template appends it). */
  title: string;
  description: string;
  /** Path starting with "/", e.g. "/services". Used for the canonical URL and og:url. */
  path: string;
  /** Image for social cards (1200x630 JPEG/PNG works everywhere). Defaults to the site-wide card. */
  image?: { url: string; width?: number; height?: number; alt?: string };
  /** Pages that must not appear in search (booking confirmation, tracking...). */
  noindex?: boolean;
}

/**
 * One place that builds per-page metadata so every page has its OWN canonical URL, og:title,
 * og:url and twitter card. (A page that sets `openGraph` replaces the parent's completely, so
 * leaving fields out used to make shares of /book or /contact show the home page's title and URL.)
 */
export function pageMetadata({ title, description, path, image = DEFAULT_SHARE_IMAGE, noindex }: PageMeta): Metadata {
  const fullTitle = `${title} | ${SALON.name}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: SALON.name,
      title: fullTitle,
      description,
      url: path,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [image.url],
    },
  };
}

/** Google shows about 155-160 characters: keep the main sentence, add the optional tail only if it still fits. */
export function fitDescription(main: string, tail = "", max = 158): string {
  const text = main.trim();
  if (text.length + tail.length <= max) return text + tail;
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}
