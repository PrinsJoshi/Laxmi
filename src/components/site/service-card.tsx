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
      className="group shadow-soft relative block aspect-[4/5] overflow-hidden rounded-3xl bg-[#0b1511] ring-1 ring-white/20"
    >
      <Image
        src={serviceImage(service, "mobile")}
        alt=""
        fill
        sizes="(min-width: 1024px) 360px, (min-width: 640px) 33vw, 50vw"
        loading={priority ? "eager" : "lazy"}
        className="object-cover object-[50%_36%] transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden />
      <div className="text-on-image absolute inset-x-2.5 bottom-2.5 glass-dark rounded-2xl p-3 sm:inset-x-3 sm:bottom-3 sm:p-4">
        <h3 className="display text-lg leading-tight sm:text-2xl">{service.name}</h3>
        <p className="text-on-image-muted mt-1 flex flex-wrap items-center gap-x-2 text-[0.8rem] sm:text-sm">
          <span className="text-on-image-tint font-semibold">{priceLabel(service)}</span>
          <span aria-hidden>·</span>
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
