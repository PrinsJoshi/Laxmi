import type { Metadata } from "next";
import { LocalBusinessJsonLd, WebSiteJsonLd } from "@/components/seo/json-ld";
import { About, Faq, FinalCta, Gallery, Hero, HoursAndMap, PopularServices, PriceList, Testimonials, TrustStrip } from "@/components/site/sections";
import { SALON } from "@/config/salon";
import { DEFAULT_SHARE_IMAGE } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

const HOME_TITLE = `${SALON.name} - Men's Salon in ${SALON.city} | Book Online`;

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "en_IN", siteName: SALON.name, title: `${SALON.name} - ${SALON.tagline}`, description: SALON.description, url: "/", images: [DEFAULT_SHARE_IMAGE] },
  twitter: { card: "summary_large_image", title: `${SALON.name} - ${SALON.tagline}`, description: SALON.description, images: [DEFAULT_SHARE_IMAGE.url] },
};

export default async function HomePage() {
  const settings = await getSettings();
  return (
    <>
      <LocalBusinessJsonLd settings={settings} />
      <WebSiteJsonLd />
      <Hero settings={settings} />
      <TrustStrip />
      <PopularServices settings={settings} />
      <PriceList settings={settings} />
      <About />
      <Gallery />
      <Testimonials />
      <Faq settings={settings} />
      <HoursAndMap settings={settings} />
      <FinalCta />
    </>
  );
}
