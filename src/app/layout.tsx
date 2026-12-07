import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { SALON } from "@/config/salon";
import { themeInitScript } from "@/components/theme";
import { Toaster } from "@/components/ui/sonner";

// One light, geometric family for everything (variable font: any weight from 100 to 900 is available).
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SALON.siteUrl),
  title: {
    default: `${SALON.name} - Men's Salon in Ajmer | Book Online`,
    template: `%s | ${SALON.name}`,
  },
  description: SALON.description,
  applicationName: SALON.name,
  keywords: [
    "salon in Ajmer",
    "men's salon Ajmer",
    "haircut Ajmer",
    "beard styling Ajmer",
    "hair spa Ajmer",
    "facial Ajmer",
    "hair colour Ajmer",
    "barber shop Ajmer",
    "Laxmi Hair Art Salon",
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: SALON.name,
    title: `${SALON.name} - ${SALON.tagline}`,
    description: SALON.description,
  },
  twitter: { card: "summary_large_image", title: SALON.name, description: SALON.description },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
  // Google Search Console / Bing Webmaster "HTML tag" verification codes (optional, set in the host's env)
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined, other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined },
  // regional hints for local search
  other: { "geo.region": "IN-RJ", "geo.placename": SALON.city },
  category: "Beauty & Personal Care",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#c6d8ce" },
    { media: "(prefers-color-scheme: dark)", color: "#07110d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${outfit.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
