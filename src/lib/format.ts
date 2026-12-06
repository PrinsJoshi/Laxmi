import type { Service } from "@/lib/types";

export const rupees = (n: number) => `₹${new Intl.NumberFormat("en-IN").format(n)}`;

export const priceLabel = (s: Pick<Service, "price" | "priceFrom">) => (s.priceFrom ? `Starting ${rupees(s.price)}` : rupees(s.price));

export const CATEGORY_LABEL = {
  hair: "Hair",
  beard: "Beard & Shave",
  spa: "Spa & Grooming",
} as const;

/** 1200x630 JPEG share card used for Open Graph / Twitter previews */
export const serviceShareImage = (s: Pick<Service, "image">) => `/images/og/${s.image}.jpg`;

export const serviceImage = (s: Pick<Service, "image">, form: "desktop" | "mobile") => `/images/services/${s.image}-${form}.webp`;
