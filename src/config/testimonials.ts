/**
 * Customer testimonials.
 *
 * IMPORTANT: only add REAL reviews from real customers (with their permission).
 * The entries marked `sample: true` are layout placeholders so you can see the design in
 * development - they are NEVER rendered in the production build. When this list has no real
 * entries the section shows a "review us on Google" prompt instead.
 */
export interface Testimonial {
  name: string;
  text: string;
  service?: string;
  /** 1-5 */
  rating?: number;
  sample?: boolean;
}

export const TESTIMONIALS: Testimonial[] = [
  // --- add real reviews here, e.g.:
  // { name: "Customer name", text: "Review text...", service: "Premium Haircut", rating: 5 },

  // --- development-only placeholders (hidden in production) ---
  { name: "Sample customer", service: "Premium Haircut", rating: 5, sample: true, text: "Placeholder review text so you can preview the layout. Replace with a real customer review." },
  { name: "Sample customer", service: "Beard Styling", rating: 5, sample: true, text: "Placeholder review text so you can preview the layout. Replace with a real customer review." },
  { name: "Sample customer", service: "Hair Spa", rating: 5, sample: true, text: "Placeholder review text so you can preview the layout. Replace with a real customer review." },
];

export function visibleTestimonials(): Testimonial[] {
  const showSamples = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SHOW_SAMPLE_TESTIMONIALS === "true";
  return TESTIMONIALS.filter((t) => showSamples || !t.sample);
}
