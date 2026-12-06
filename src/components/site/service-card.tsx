import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon, ClockIcon } from "lucide-react";
import { formatDuration } from "@/lib/time";
import { priceLabel, serviceImage } from "@/lib/format";
import type { Service } from "@/lib/types";

/** Portrait photo card (home page "popular services"). */
export function ServicePhotoCard({ service, priority }: { service: Service; priority?: boolean }) {
  return (
    <Link
      href={`/services/${service.id}`}
      className="group shadow-soft relative block aspect-[4/5] overflow-hidden rounded-2xl bg-[#0f1512] ring-1 ring-black/5 dark:ring-white/10"
    >
      <Image
        src={serviceImage(service, "mobile")}
        alt=""
        fill
        sizes="(min-width: 1024px) 360px, (min-width: 640px) 33vw, 50vw"
        loading={priority ? "eager" : "lazy"}
        className="object-cover object-[50%_36%] transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" aria-hidden />
      <div className="text-on-image absolute inset-x-0 bottom-0 p-4 sm:p-5">
        <h3 className="display text-xl leading-tight sm:text-2xl">{service.name}</h3>
        <p className="text-on-image-muted mt-1 flex flex-col gap-0.5 text-sm sm:flex-row sm:items-center sm:gap-2">
          <span className="text-on-image-copper font-semibold">{priceLabel(service)}</span>
          <span aria-hidden className="hidden sm:inline">·</span>
          <span className="inline-flex items-center gap-1">
            <ClockIcon className="size-3.5" aria-hidden /> {formatDuration(service.durationMin)}
          </span>
        </p>
        <span className="text-on-image mt-3 hidden items-center gap-1.5 text-sm font-medium opacity-0 transition-opacity group-hover:opacity-100 sm:inline-flex">
          View details <ArrowRightIcon className="size-4" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
