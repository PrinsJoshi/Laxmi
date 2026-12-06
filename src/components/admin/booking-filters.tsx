"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** GET form: search text + optional date. Keeps the current status tab. */
export function BookingFilters({ status, q, date }: { status: string; q: string; date: string }) {
  const router = useRouter();
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const p = new URLSearchParams({ status });
        const text = String(f.get("q") ?? "").trim();
        const d = String(f.get("date") ?? "");
        if (text) p.set("q", text);
        if (d) p.set("date", d);
        router.push(`/admin/bookings?${p.toString()}`);
      }}
    >
      <div className="relative min-w-[12rem] flex-1">
        <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" aria-hidden />
        <Input name="q" defaultValue={q} placeholder="Search name, phone or booking ID" className="pl-10" aria-label="Search bookings" key={`q-${q}`} />
      </div>
      <Input name="date" type="date" defaultValue={date} className="w-auto" aria-label="Filter by date" key={`d-${date}`} />
      <Button type="submit">Search</Button>
      {(q || date) && (
        <Button asChild variant="ghost">
          <Link href={`/admin/bookings?status=${status}`}>
            <XIcon aria-hidden /> Clear
          </Link>
        </Button>
      )}
    </form>
  );
}
