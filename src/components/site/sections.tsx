import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon, ArrowUpRightIcon, BadgeIndianRupeeIcon, ChevronDownIcon, CalendarCheckIcon, ClockIcon, MapPinIcon, PhoneIcon, ScissorsIcon, SparklesIcon, StarIcon } from "lucide-react";
import { SALON, whatsappLink } from "@/config/salon";
import { visibleTestimonials } from "@/config/testimonials";
import { WhatsAppIcon } from "@/components/icons";
import { ArtImage } from "@/components/site/art-image";
import { LogoFull } from "@/components/site/logo";
import { MapEmbed } from "@/components/site/map-embed";
import { OpenStatusPill } from "@/components/site/open-status";
import { ServicePhotoCard } from "@/components/site/service-card";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABEL, priceLabel } from "@/lib/format";
import { hoursOneLiner, summarizeHours } from "@/lib/hours";
import { formatDuration } from "@/lib/time";
import type { SalonSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  intro,
  align = "center",
  className,
  as: Tag = "h2",
}: {
  /** use "h1" on pages whose main heading this is */
  as?: "h1" | "h2";
  eyebrow: string;
  title: string;
  intro?: string;
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div className={cn("mb-10 max-w-2xl sm:mb-12", align === "center" && "mx-auto text-center", className)}>
      <p className="eyebrow">{eyebrow}</p>
      <Tag className="display mt-3 text-3xl sm:text-4xl lg:text-[2.6rem]">{title}</Tag>
      {intro && <p className="text-muted-foreground mt-4 text-base sm:text-lg">{intro}</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- hero */
const HERO_BLURB =
  "Get the perfect haircut and transform your style with professional hair styling and grooming services. A fresh look, professional care and confidence with every visit.";

export function Hero({ settings }: { settings: SalonSettings }) {
  return (
    <section>
    <div className="relative isolate overflow-hidden bg-[#07110d]">
      <div className="absolute inset-0 -z-10">
        <ArtImage
          hero
          alt="A barber giving a customer a precision haircut at Laxmi Hair Art Salon"
          desktopSrc="/images/services/haircut-desktop.webp"
          mobileSrc="/images/services/haircut-mobile.webp"
          mobilePosition="55% 20%"
          desktopPosition="75% 30%"
        />
        {/* the header floats on top of the photo: keep its area dark enough to read */}
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#07110d]/80 to-transparent" aria-hidden />
        {/* readable text on any photo: left scrim on desktop, bottom scrim on phones */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#07110d] via-[#07110d]/75 via-45% to-transparent md:bg-gradient-to-r md:from-[#07110d]/95 md:via-[#07110d]/60 md:via-45% md:to-transparent" aria-hidden />
      </div>

      <div className="container-x relative flex min-h-[max(100svh,41rem)] flex-col pt-32 pb-24 md:justify-center md:py-28">
        {/* mobile: status pill floats at the top so the barber's face stays clear of the headline */}
        <div className="absolute top-[4.75rem] left-4 md:hidden">
          <OpenStatusPill hours={settings.hours} holidays={settings.holidays} tone="image" />
        </div>
        {/* phones: headline at the top, buttons at the bottom, the barber's face stays clear in between */}
        <div className="animate-in fade-in slide-in-from-bottom-3 flex max-w-xl flex-1 flex-col justify-between duration-700 md:block md:flex-none">
          <div>
          <div className="hidden md:block">
            <OpenStatusPill hours={settings.hours} holidays={settings.holidays} tone="image" />
          </div>
          <p className="text-on-image-tint hidden text-xs font-semibold tracking-[0.24em] uppercase md:mt-6 md:block">Men&apos;s salon in {SALON.city} · Laxmi Hair Art Salon</p>
          <h1 className="display text-on-image text-[2.4rem] leading-[1.05] sm:text-6xl md:mt-3 lg:text-7xl">
            <span className="reveal-ltr md:block md:w-fit" style={{ "--reveal-delay": "0.15s" } as CSSProperties}>
              New Hair,
            </span>{" "}
            <span className="reveal-ltr md:block md:w-fit" style={{ "--reveal-delay": "0.85s" } as CSSProperties}>
              New Look,
            </span>{" "}
            <span className="reveal-ltr text-on-image-tint md:block md:w-fit" style={{ "--reveal-delay": "1.55s" } as CSSProperties}>
              New Confidence!
            </span>
          </h1>
          <p className="text-on-image-muted mt-4 hidden max-w-lg text-[0.95rem] leading-relaxed sm:text-lg md:mt-5 md:block">
            {HERO_BLURB}
          </p>
          </div>
          <div>
          <div className="flex flex-col gap-3 sm:flex-row md:mt-8">
            <Button asChild variant="glow" size="lg" className="h-14 px-8 text-base">
              <Link href="/book">
                <CalendarCheckIcon aria-hidden /> Book Your Appointment
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="glass-dark text-on-image h-12 px-8 text-base hover:bg-white/20 hover:text-white sm:h-14">
              <Link href="/services">
                Our Services <ArrowRightIcon aria-hidden />
              </Link>
            </Button>
          </div>
          <p className="text-on-image-muted mt-5 hidden flex-wrap items-center gap-x-5 gap-y-2 text-sm sm:flex md:mt-6">
            <span className="inline-flex items-center gap-1.5">
              <MapPinIcon className="size-4" aria-hidden /> {SALON.city}, {SALON.region}
            </span>
            <a href={`tel:${SALON.phoneE164}`} className="hover:text-on-image inline-flex items-center gap-1.5">
              <PhoneIcon className="size-4" aria-hidden /> {SALON.phoneDisplay}
            </a>
          </p>
          </div>
        </div>
        <HeroFacts settings={settings} />
      </div>
    </div>
    </section>
  );
}

/** Glass "at a glance" card on large screens: label on the left, value on the right. */
function HeroFacts({ settings }: { settings: SalonSettings }) {
  const rows = summarizeHours(settings.hours);
  return (
    <aside aria-label="Opening hours at a glance" className="glass-dark text-on-image absolute right-4 bottom-10 hidden w-[21rem] rounded-[1.75rem] p-6 lg:block xl:right-8 xl:w-[23rem]">
      <div className="flex items-center justify-between">
        <h2 className="display text-xl">At a glance</h2>
        <Link href="/contact" aria-label="Contact and directions" className="text-on-image-muted hover:text-on-image">
          <ArrowUpRightIcon className="size-5" aria-hidden />
        </Link>
      </div>
      <dl className="mt-5 space-y-3 text-[0.95rem]">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-4">
            <dt className="text-on-image-muted">{r.label}</dt>
            <dd className={r.closed ? "text-on-image-tint font-medium" : ""}>{r.value}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-on-image-muted">Payment</dt>
          <dd>At the salon</dd>
        </div>
      </dl>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/15 pt-4">
        <span className="text-on-image-muted text-sm">No login needed</span>
        <Link href="/book" className="bg-glow text-glow-foreground inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold">
          Book now <ArrowRightIcon className="size-4" aria-hidden />
        </Link>
      </div>
    </aside>
  );
}

/* --------------------------------------------------------- trust strip */
export function TrustStrip() {
  const items = [
    { icon: CalendarCheckIcon, title: "Book in a minute", text: "No login, no app" },
    { icon: BadgeIndianRupeeIcon, title: "Pay at salon", text: "Cash or UPI" },
    { icon: ClockIcon, title: "9 AM - 10 PM", text: "Closed every Tuesday" },
    { icon: ScissorsIcon, title: "Professional barbers", text: "Careful, friendly service" },
  ];
  return (
    <section aria-label="Highlights" className="py-6 sm:py-8">
      <ul className="container-x grid grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map(({ icon: Icon, title, text }) => (
          <li key={title} className="card-surface flex items-center gap-3 p-3.5 sm:p-4">
            <span className="bg-primary/15 text-primary dark:text-tint-text flex size-11 shrink-0 items-center justify-center rounded-full">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-medium">{title}</span>
              <span className="text-muted-foreground block text-[0.8rem]">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------ popular services */
export function PopularServices({ settings }: { settings: SalonSettings }) {
  const popular = settings.services.filter((s) => s.active && s.popular).slice(0, 6);
  if (!popular.length) return null;
  return (
    <section className="section-y">
      <div className="container-x">
        <SectionHeading eyebrow="Popular services in Ajmer" title="Grooming that fits the way you live" intro="From a sharp everyday cut to a full hair spa - pick what you need and book your slot in a minute." />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          {popular.map((s, i) => (
            <ServicePhotoCard key={s.id} service={s} priority={i < 2} />
          ))}
        </div>
        <div className="mt-10 text-center">
          <Button asChild variant="outline" size="lg">
            <Link href="/services">
              See all services & prices <ArrowRightIcon aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------- price list */
export function PriceList({ settings }: { settings: SalonSettings }) {
  const active = settings.services.filter((s) => s.active);
  const groups = (["hair", "beard", "spa"] as const)
    .map((cat) => ({ cat, items: active.filter((s) => s.category === cat) }))
    .filter((g) => g.items.length);
  return (
    <section className="bg-surface-2 border-hairline section-y border-y">
      <div className="container-x">
        <SectionHeading eyebrow="Haircut & grooming prices in Ajmer" title="Clear prices, no surprises" intro="The price you see is the price you pay at the salon. Choose several services and the total adds up automatically when you book." />
        <div className="grid gap-5 lg:grid-cols-3">
          {groups.map(({ cat, items }) => (
            <div key={cat} className="card-surface p-5 sm:p-6">
              <h3 className="display text-tint-text mb-4 text-2xl">{CATEGORY_LABEL[cat]}</h3>
              <ul className="divide-hairline divide-y">
                {items.map((s) => (
                  <li key={s.id}>
                    <Link href={`/services/${s.id}`} className="hover:text-primary group flex items-baseline justify-between gap-3 py-3.5">
                      <span>
                        <span className="block text-[0.95rem] font-medium">{s.name}</span>
                        <span className="text-muted-foreground block text-xs">{formatDuration(s.durationMin)}</span>
                      </span>
                      <span className="text-foreground shrink-0 text-right font-semibold">{priceLabel(s)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <Button asChild size="lg" className="h-14 px-8 text-base">
            <Link href="/book">
              <CalendarCheckIcon aria-hidden /> Book Appointment
            </Link>
          </Button>
          <p className="text-muted-foreground text-sm">{SALON.payment}. Online payment coming soon.</p>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- about */
export function About() {
  const pillars = [
    { icon: ScissorsIcon, title: "Skilled barbers", text: "Careful cuts and clean finishing, tailored to you." },
    { icon: SparklesIcon, title: "Complete grooming", text: "Haircut, beard, hair spa, facial and colour under one roof." },
    { icon: CalendarCheckIcon, title: "Easy booking", text: "Pick your services and time online. Pay at the salon." },
  ];
  return (
    <section className="section-y">
      <div className="container-x grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="border-tint/50 absolute -top-4 -left-4 hidden size-full rounded-3xl border sm:block" aria-hidden />
          <div className="shadow-lift relative aspect-[4/5] overflow-hidden rounded-3xl bg-[#0b1511]">
            <Image src="/images/services/beard-shave-mobile.webp" alt="Barber styling a customer's beard" fill sizes="(min-width: 1024px) 520px, 90vw" className="object-cover object-[50%_28%]" />
          </div>
        </div>
        <div>
          <p className="eyebrow">About the salon</p>
          <h2 className="display mt-3 text-3xl sm:text-4xl lg:text-[2.6rem]">Where grooming becomes an art</h2>
          <div className="text-muted-foreground mt-5 space-y-4 text-base sm:text-lg">
            <p>
              {SALON.name} is a men&apos;s salon in {SALON.city}, {SALON.region}, built around one simple idea: you should walk out looking sharper and feeling more confident than when you walked in.
            </p>
            <p>Our barbers take the time to listen, then shape your hair and beard with care - whether it&apos;s a quick trim before work, a relaxing hair spa or a fresh new colour.</p>
          </div>
          <ul className="mt-8 grid gap-5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {pillars.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon className="text-tint size-6" aria-hidden />
                <h3 className="mt-3 font-sans text-[0.95rem] font-semibold">{title}</h3>
                <p className="text-muted-foreground mt-1 text-sm">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- gallery */
const GALLERY = [
  { key: "haircut", alt: "Haircut service poster" },
  { key: "beard-shave", alt: "Beard and shave service poster" },
  { key: "hair-spa", alt: "Hair spa service poster" },
  { key: "facial", alt: "Facial service poster" },
  { key: "head-massage", alt: "Head massage service poster" },
  { key: "hair-color", alt: "Hair colour service poster" },
] as const;

export function Gallery() {
  return (
    <section className="bg-surface-2 border-hairline section-y border-y">
      <div className="container-x">
        <SectionHeading eyebrow="Gallery" title="A look inside the salon" intro="The chair, the tools and the finish - here is what a visit to Laxmi Hair Art Salon looks like." />
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {GALLERY.map((g, i) => (
            <li key={g.key} className="shadow-soft relative aspect-[4/5] overflow-hidden rounded-2xl bg-[#0b1511] ring-1 ring-white/20">
              <Image
                src={`/images/posters/${g.key}-mobile.webp`}
                alt={g.alt}
                fill
                sizes="(min-width: 1024px) 360px, 50vw"
                loading={i < 2 ? "eager" : "lazy"}
                className="object-cover object-top transition-transform duration-700 hover:scale-[1.03]"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* --------------------------------------------------------- testimonials */
export function Testimonials() {
  const items = visibleTestimonials();
  return (
    <section className="section-y">
      <div className="container-x">
        <SectionHeading eyebrow="Customer love" title="What our customers say" />
        {items.length ? (
          <ul className="grid gap-4 md:grid-cols-3">
            {items.map((t, i) => (
              <li key={i} className="card-surface relative flex flex-col p-6">
                {t.sample && <span className="bg-warning/15 text-warning absolute top-3 right-3 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase">Sample - dev only</span>}
                <div className="text-tint flex gap-0.5" aria-label={`${t.rating ?? 5} out of 5 stars`}>
                  {Array.from({ length: t.rating ?? 5 }).map((_, n) => (
                    <StarIcon key={n} className="size-4 fill-current" aria-hidden />
                  ))}
                </div>
                <p className="mt-4 flex-1 text-[0.95rem] leading-relaxed">&ldquo;{t.text}&rdquo;</p>
                <p className="mt-5 text-sm font-semibold">
                  {t.name}
                  {t.service && <span className="text-muted-foreground block text-xs font-normal">{t.service}</span>}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="card-surface mx-auto max-w-xl p-8 text-center">
            <StarIcon className="text-tint mx-auto size-8" aria-hidden />
            <p className="display mt-4 text-2xl">Been to {SALON.shortName} Hair Art Salon?</p>
            <p className="text-muted-foreground mt-2">Your review helps other people in {SALON.city} find us. We read every one.</p>
            <Button asChild variant="outline" size="lg" className="mt-6">
              <a href={SALON.mapsUrl} target="_blank" rel="noopener noreferrer">
                Review us on Google
              </a>
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------ hours + location */
export function HoursAndMap({ settings }: { settings: SalonSettings }) {
  const rows = summarizeHours(settings.hours);
  return (
    <section className="bg-surface-2 border-hairline section-y border-y" id="visit">
      <div className="container-x">
        <SectionHeading eyebrow="Visit us in Ajmer" title="Opening hours & location" />
        <div className="grid gap-5 lg:grid-cols-5">
          <div className="card-surface flex flex-col p-6 sm:p-8 lg:col-span-2">
            <OpenStatusPill hours={settings.hours} holidays={settings.holidays} className="self-start" />
            <h3 className="display mt-6 text-2xl">Opening hours</h3>
            <ul className="divide-hairline mt-3 divide-y">
              {rows.map((r) => (
                <li key={r.label} className="flex justify-between gap-4 py-3 text-[0.95rem]">
                  <span className="font-medium">{r.label}</span>
                  <span className={r.closed ? "text-tint-text font-semibold" : "text-muted-foreground"}>{r.value}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 space-y-2.5">
              <p className="flex items-start gap-2.5 text-sm">
                <MapPinIcon className="text-tint mt-0.5 size-4 shrink-0" aria-hidden /> {SALON.address}
              </p>
              <p className="text-muted-foreground flex items-center gap-2.5 text-sm">
                <BadgeIndianRupeeIcon className="text-tint size-4 shrink-0" aria-hidden /> {SALON.payment}
              </p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 pt-2">
              <Button asChild size="lg">
                <a href={`tel:${SALON.phoneE164}`}>
                  <PhoneIcon aria-hidden /> Call
                </a>
              </Button>
              <Button asChild size="lg" variant="whatsapp">
                <a href={whatsappLink("Hi! I would like to book an appointment.")} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon className="size-4" /> WhatsApp
                </a>
              </Button>
            </div>
          </div>
          <div className="card-surface relative min-h-[320px] overflow-hidden lg:col-span-3 lg:min-h-[460px]">
            <MapEmbed />
            <Button asChild size="sm" className="absolute right-3 bottom-3 shadow-lift">
              <a href={SALON.mapsUrl} target="_blank" rel="noopener noreferrer">
                <MapPinIcon aria-hidden /> Get directions
              </a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ FAQ */
export function Faq({ settings }: { settings: SalonSettings }) {
  const active = settings.services.filter((s) => s.active);
  const haircuts = active.filter((s) => s.category === "hair" && s.id !== "hair-color" && !s.priceFrom).slice(0, 3);
  const beard = active.filter((s) => s.category === "beard").slice(0, 3);
  const list = (items: typeof active) => items.map((s) => `${s.name} ${priceLabel(s)}`).join(", ");
  const items = [
    {
      q: "What are your opening hours?",
      a: `${hoursOneLiner(settings.hours)}. You can book any time slot inside these hours online.`,
    },
    {
      q: `How much does a haircut cost in ${SALON.city}?`,
      a: haircuts.length
        ? `${list(haircuts)}.${beard.length ? ` Beard services: ${list(beard)}.` : ""} See the full list on our services page - the price you see is the price you pay at the salon.`
        : "See our services page for the current price list.",
    },
    {
      q: "How do I book an appointment?",
      a: `Tap "Book Appointment", choose your services, a date and a time, then enter your name and mobile number. It takes about a minute and you do not need an account. You can also call or WhatsApp us on ${SALON.phoneDisplay}.`,
    },
    {
      q: "Do I have to pay online?",
      a: "No. You pay at the salon after your service, by cash or UPI.",
    },
    {
      q: "Can I book more than one service in a visit?",
      a: "Yes. Select as many services as you like - for example a haircut with a beard trim. The total price and the time needed are added up for you, and we reserve the full time.",
    },
    {
      q: "How do I change or cancel my booking?",
      a: `Call or WhatsApp us on ${SALON.phoneDisplay} and we will change it for you. You can check your booking status any time on the Track Booking page with your booking ID and mobile number.`,
    },
    {
      q: `Where is ${SALON.name} located?`,
      a: `${SALON.address}. Use the map below for directions.`,
    },
  ];
  return (
    <section className="section-y" id="faq">
      <div className="container-x">
        <SectionHeading eyebrow="Questions" title="Good to know before you visit" />
        <div className="mx-auto max-w-3xl space-y-3">
          {items.map((it) => (
            <details key={it.q} className="card-surface group px-5 py-4 open:shadow-lift">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                {it.q}
                <ChevronDownIcon className="text-tint size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="text-muted-foreground mt-3 text-[0.95rem] leading-relaxed">{it.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ final CTA */
export function FinalCta() {
  return (
    <section className="section-y">
      <div className="container-x">
        <div className="text-on-image shadow-lift relative isolate overflow-hidden rounded-[2rem] border border-white/15 bg-[radial-gradient(60rem_30rem_at_85%_-20%,rgb(120_150_60/0.35),transparent_60%),linear-gradient(135deg,#0f3d2c,#0a2118_62%,#12392d)] px-6 py-12 text-center sm:px-12 sm:py-16">
          <div className="absolute inset-0 -z-10 opacity-[0.07] dark:opacity-[0.12]" aria-hidden>
            <LogoFull width={520} className="absolute -right-24 -bottom-24 hidden rotate-[8deg] sm:block" />
          </div>
          <h2 className="display text-3xl sm:text-5xl">Ready for a fresh look?</h2>
          <p className="mx-auto mt-4 max-w-lg text-base opacity-90 sm:text-lg">Pick your services, choose a time that suits you and we&apos;ll have a chair ready.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild variant="glow" size="lg" className="h-14 px-8 text-base">
              <Link href="/book">
                <CalendarCheckIcon aria-hidden /> Book Your Appointment
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="h-14 border border-white/30 bg-white/10 px-8 text-base text-white hover:bg-white/20 hover:text-white">
              <a href={`tel:${SALON.phoneE164}`}>
                <PhoneIcon aria-hidden /> {SALON.phoneDisplay}
              </a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
