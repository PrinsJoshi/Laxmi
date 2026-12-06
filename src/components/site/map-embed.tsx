import { SALON } from "@/config/salon";

/** Google Maps embed (no API key needed). Softened in dark mode so it does not glare. */
export function MapEmbed({ className }: { className?: string }) {
  const src = `https://www.google.com/maps?q=${encodeURIComponent(SALON.mapsQuery)}&hl=en&z=15&output=embed`;
  return (
    <iframe
      title={`Map showing ${SALON.name}, ${SALON.city}`}
      src={src}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
      className={`size-full border-0 dark:[filter:invert(0.92)_hue-rotate(180deg)_contrast(0.9)_brightness(0.95)] ${className ?? ""}`}
    />
  );
}
