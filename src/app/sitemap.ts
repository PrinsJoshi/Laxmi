import type { MetadataRoute } from "next";
import { SALON } from "@/config/salon";
import { getSettings } from "@/lib/settings";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { services } = await getSettings();
  const base = SALON.siteUrl.replace(/\/$/, "");
  const pages: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/services`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/book`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/contact`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
  ];
  const detail: MetadataRoute.Sitemap = services.filter((s) => s.active).map((s) => ({ url: `${base}/services/${s.id}`, changeFrequency: "monthly", priority: 0.7 }));
  return [...pages, ...detail];
}
