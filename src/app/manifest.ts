import type { MetadataRoute } from "next";
import { SALON } from "@/config/salon";

/** Lets phones offer "Add to Home Screen" so regulars can open the booking page like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SALON.name,
    short_name: SALON.shortName,
    description: SALON.description,
    id: "/",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "en-IN",
    categories: ["lifestyle", "beauty"],
    background_color: "#f6f3ec",
    theme_color: "#1f4d3b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
    shortcuts: [
      { name: "Book appointment", short_name: "Book", url: "/book", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Track booking", short_name: "Track", url: "/track", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
