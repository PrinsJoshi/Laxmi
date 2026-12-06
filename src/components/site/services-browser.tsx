"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { CalendarCheckIcon, ClockIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABEL, priceLabel, serviceImage } from "@/lib/format";
import { formatDuration } from "@/lib/time";
import type { Service, ServiceCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILTERS: { key: "all" | ServiceCategory; label: string }[] = [
  { key: "all", label: "All services" },
  { key: "hair", label: CATEGORY_LABEL.hair },
  { key: "beard", label: CATEGORY_LABEL.beard },
  { key: "spa", label: CATEGORY_LABEL.spa },
];

export function ServicesBrowser({ services }: { services: Service[] }) {
  const [filter, setFilter] = useState<"all" | ServiceCategory>("all");
  const shown = filter === "all" ? services : services.filter((s) => s.category === filter);

  return (
    <div>
      <div role="tablist" aria-label="Filter services" className="no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            type="button"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "min-h-11 shrink-0 rounded-full border px-5 text-sm font-medium transition-colors",
              filter === f.key ? "bg-primary text-primary-foreground border-primary" : "border-border bg-card text-foreground hover:bg-secondary"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ul className="grid gap-4 md:grid-cols-2">
        {shown.map((s) => (
          <li key={s.id}>
            <article className="card-surface flex h-full flex-col overflow-hidden sm:flex-row">
              <Link href={`/services/${s.id}`} className="relative block aspect-[16/9] shrink-0 bg-[#0f1512] sm:aspect-auto sm:w-40" tabIndex={-1} aria-hidden>
                <Image src={serviceImage(s, "mobile")} alt="" fill sizes="(min-width: 640px) 160px, 100vw" className="object-cover object-[50%_32%]" />
              </Link>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="display text-xl leading-tight">
                    <Link href={`/services/${s.id}`} className="hover:text-primary">
                      {s.name}
                    </Link>
                  </h3>
                  <p className="text-copper-text shrink-0 text-right text-base font-bold">{priceLabel(s)}</p>
                </div>
                <p className="text-muted-foreground mt-2 flex-1 text-sm">{s.description}</p>
                <p className="text-muted-foreground mt-3 inline-flex items-center gap-1.5 text-sm">
                  <ClockIcon className="size-4" aria-hidden /> {formatDuration(s.durationMin)}
                </p>
                <div className="mt-4 flex gap-2.5">
                  <Button asChild className="flex-1">
                    <Link href={`/book?services=${s.id}`}>
                      <CalendarCheckIcon aria-hidden /> Book
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={`/services/${s.id}`}>Details</Link>
                  </Button>
                </div>
              </div>
            </article>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="text-muted-foreground py-10 text-center">No services in this category yet.</p>}
    </div>
  );
}
