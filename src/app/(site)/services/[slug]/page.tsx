import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeftIcon, BadgeIndianRupeeIcon, CalendarCheckIcon, CheckIcon, ClockIcon } from "lucide-react";
import { BreadcrumbJsonLd, ServiceJsonLd } from "@/components/seo/json-ld";
import { ArtImage } from "@/components/site/art-image";
import { ServicePhotoCard } from "@/components/site/service-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SALON } from "@/config/salon";
import { CATEGORY_LABEL, priceLabel, serviceImage, serviceShareImage } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { fitDescription, pageMetadata } from "@/lib/seo";
import { formatDuration } from "@/lib/time";

export async function generateStaticParams() {
  const { services } = await getSettings();
  return services.filter((s) => s.active).map((s) => ({ slug: s.id }));
}

export async function generateMetadata({ params }: PageProps<"/services/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const service = (await getSettings()).services.find((s) => s.id === slug && s.active);
  if (!service) return { title: "Service not found" };
  return pageMetadata({
    title: `${service.name} in ${SALON.city} - ${priceLabel(service)}`,
    description: fitDescription(`${service.description} ${formatDuration(service.durationMin)} · ${priceLabel(service)} at ${SALON.name}, ${SALON.city}.`, " Book online, pay at the salon."),
    path: `/services/${service.id}`,
    image: { url: serviceShareImage(service), width: 1200, height: 630, alt: `${service.name} at ${SALON.name}` },
  });
}

export default function ServicePage({ params }: PageProps<"/services/[slug]">) {
  return (
    <Suspense fallback={<ServiceSkeleton />}>
      <ServiceContent params={params} />
    </Suspense>
  );
}

function ServiceSkeleton() {
  return (
    <div className="container-x space-y-6 py-10">
      <Skeleton className="h-64 w-full rounded-3xl" />
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

async function ServiceContent({ params }: { params: PageProps<"/services/[slug]">["params"] }) {
  const { slug } = await params;
  const settings = await getSettings();
  const service = settings.services.find((s) => s.id === slug && s.active);
  if (!service) notFound();
  const others = settings.services.filter((s) => s.active && s.id !== service.id && s.image !== service.image);
  const related = [...others.filter((s) => s.category === service.category), ...others.filter((s) => s.category !== service.category)].slice(0, 3);

  return (
    <>
      <ServiceJsonLd service={service} />
      <BreadcrumbJsonLd
        trail={[
          { name: "Services", path: "/services" },
          { name: service.name, path: `/services/${service.id}` },
        ]}
      />
      <section>
      <div className="relative isolate overflow-hidden bg-[#07110d]">
        <div className="absolute inset-0 -z-10">
          <ArtImage
            hero
            alt={`${service.name} at ${SALON.name}`}
            desktopSrc={serviceImage(service, "desktop")}
            mobileSrc={serviceImage(service, "mobile")}
            mobilePosition="50% 30%"
            desktopPosition="78% 30%"
          />
          <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#07110d]/80 to-transparent" aria-hidden />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07110d] via-[#07110d]/70 via-40% to-transparent md:bg-gradient-to-r md:from-[#07110d]/95 md:via-[#07110d]/55 md:to-transparent" aria-hidden />
        </div>
        <div className="container-x flex min-h-[max(70svh,30rem)] flex-col justify-end pt-32 pb-10 md:justify-center md:py-28">
          <Link href="/services" className="text-on-image-muted hover:text-on-image absolute top-[4.75rem] left-4 inline-flex items-center gap-1.5 text-sm sm:left-6 lg:left-auto">
            <ArrowLeftIcon className="size-4" aria-hidden /> All services
          </Link>
          <div className="max-w-xl">
            <p className="text-on-image-tint text-xs font-semibold tracking-[0.24em] uppercase">{CATEGORY_LABEL[service.category]}</p>
            <h1 className="display text-on-image mt-3 text-4xl sm:text-5xl lg:text-6xl">{service.name}</h1>
            <p className="text-on-image-muted mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-base">
              <span className="text-on-image-tint text-xl font-semibold">{priceLabel(service)}</span>
              <span className="inline-flex items-center gap-1.5">
                <ClockIcon className="size-4" aria-hidden /> {formatDuration(service.durationMin)}
              </span>
            </p>
          </div>
        </div>
      </div>
      </section>

      <section className="section-y">
        <div className="container-x grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-14">
          <div>
            <h2 className="display text-3xl">About this service</h2>
            <p className="text-muted-foreground mt-4 text-lg">{service.description}</p>

            {service.includes.length > 0 && (
              <>
                <h3 className="display mt-10 text-2xl">What&apos;s included</h3>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {service.includes.map((i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="bg-primary/10 text-primary dark:text-tint-text mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full">
                        <CheckIcon className="size-3.5" aria-hidden />
                      </span>
                      <span>{i}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <div className="card-surface mt-10 grid gap-4 p-5 sm:grid-cols-2">
              <p className="flex items-start gap-3 text-sm">
                <ClockIcon className="text-tint mt-0.5 size-5 shrink-0" aria-hidden />
                <span>
                  <span className="block font-semibold">Takes about {formatDuration(service.durationMin)}</span>
                  <span className="text-muted-foreground">Combine with other services and we add the time up for you.</span>
                </span>
              </p>
              <p className="flex items-start gap-3 text-sm">
                <BadgeIndianRupeeIcon className="text-tint mt-0.5 size-5 shrink-0" aria-hidden />
                <span>
                  <span className="block font-semibold">Pay at the salon</span>
                  <span className="text-muted-foreground">Cash or UPI after your service. Nothing to pay online.</span>
                </span>
              </p>
            </div>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="card-surface p-6">
              <p className="text-muted-foreground text-sm">{service.priceFrom ? "Starting at" : "Price"}</p>
              <p className="display text-5xl">₹{service.price}</p>
              <p className="text-muted-foreground mt-1 text-sm">{formatDuration(service.durationMin)} · pay at salon</p>
              <Button asChild size="lg" className="mt-6 h-14 w-full text-base">
                <Link href={`/book?services=${service.id}`}>
                  <CalendarCheckIcon aria-hidden /> Book this service
                </Link>
              </Button>
              <p className="text-muted-foreground mt-3 text-center text-xs">You can add more services on the next step.</p>
            </div>
          </aside>
        </div>
      </section>

      {related.length > 0 && (
        <section className="bg-surface-2 border-hairline section-y border-t">
          <div className="container-x">
            <h2 className="display mb-8 text-center text-3xl">You might also like</h2>
            <div className="mx-auto grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
              {related.map((s) => (
                <ServicePhotoCard key={s.id} service={s} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
