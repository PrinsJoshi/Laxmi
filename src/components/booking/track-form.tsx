"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon, Loader2Icon, SearchIcon } from "lucide-react";
import type { z } from "zod";
import { BookingDetails } from "@/components/booking/booking-details";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SALON } from "@/config/salon";
import type { PublicBooking } from "@/lib/booking/service";
import { trackSchema } from "@/lib/validation";

type Values = z.input<typeof trackSchema>;

export function TrackForm() {
  const search = useSearchParams();
  const prefill = (search.get("id") ?? "").toUpperCase().slice(0, 20);
  const [booking, setBooking] = useState<PublicBooking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { register, handleSubmit, formState, setError: setFieldError } = useForm<Values>({
    resolver: zodResolver(trackSchema),
    defaultValues: { bookingId: prefill, phone: "" },
  });
  const { errors } = formState;
  const idField = register("bookingId");
  const phoneField = register("phone");

  const onSubmit = handleSubmit(async (data) => {
    setBusy(true);
    setError(null);
    setBooking(null);
    try {
      const res = await fetch("/api/bookings/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = (await res.json().catch(() => null)) as
        | { ok: true; booking: PublicBooking }
        | { ok: false; message: string; fieldErrors?: Record<string, string> }
        | null;
      if (res.ok && json?.ok) {
        setBooking(json.booking);
      } else if (json && !json.ok) {
        if (json.fieldErrors) for (const [k, m] of Object.entries(json.fieldErrors)) setFieldError(k as keyof Values, { message: m });
        setError(json.message);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  });

  return (
    <div className="mx-auto max-w-xl">
      <form onSubmit={onSubmit} noValidate className="card-surface space-y-5 p-5 sm:p-7">
        <div>
          <Label htmlFor="bookingId" className="mb-2">
            Booking ID
          </Label>
          <Input
            id="bookingId"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="LHA-261205-K7M2"
            className="font-mono tracking-wide uppercase"
            aria-invalid={Boolean(errors.bookingId)}
            aria-describedby={errors.bookingId ? "err-id" : undefined}
            {...idField}
            onChange={(e) => {
              e.target.value = e.target.value.toUpperCase();
              return idField.onChange(e);
            }}
          />
          {errors.bookingId && (
            <p id="err-id" role="alert" className="text-destructive mt-1.5 flex items-center gap-1.5 text-sm">
              <AlertCircleIcon className="size-4 shrink-0" aria-hidden /> {errors.bookingId.message}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="track-phone" className="mb-2">
            Mobile number used for booking
          </Label>
          <div className="flex">
            <span className="border-input bg-muted text-muted-foreground flex h-11 items-center rounded-l-xl border border-r-0 px-3.5">+91</span>
            <Input
              id="track-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="10-digit mobile number"
              className="rounded-l-none"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? "err-track-phone" : undefined}
              {...phoneField}
              onChange={(e) => {
                let d = e.target.value.replace(/\D/g, "");
                if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
                else if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
                e.target.value = d.slice(0, 10);
                return phoneField.onChange(e);
              }}
            />
          </div>
          {errors.phone && (
            <p id="err-track-phone" role="alert" className="text-destructive mt-1.5 flex items-center gap-1.5 text-sm">
              <AlertCircleIcon className="size-4 shrink-0" aria-hidden /> {errors.phone.message}
            </p>
          )}
        </div>

        <Button type="submit" size="lg" className="h-12 w-full" disabled={busy} aria-busy={busy}>
          {busy ? (
            <>
              <Loader2Icon className="animate-spin" aria-hidden /> Checking...
            </>
          ) : (
            <>
              <SearchIcon aria-hidden /> Track booking
            </>
          )}
        </Button>

        {error && (
          <div role="alert" className="border-destructive/30 bg-destructive/10 flex items-start gap-3 rounded-xl border p-3.5 text-sm">
            <AlertCircleIcon className="text-destructive mt-0.5 size-5 shrink-0" aria-hidden />
            <p>{error}</p>
          </div>
        )}
      </form>

      <div aria-live="polite" className="mt-8">
        {booking && (
          <div className="space-y-4">
            <BookingDetails booking={booking} />
            <p className="text-muted-foreground text-center text-sm">
              To change or cancel, call or WhatsApp {SALON.phoneDisplay}.{" "}
              {(booking.status === "Cancelled" || booking.status === "Completed") && (
                <Link href="/book" className="text-foreground underline underline-offset-4">
                  Book again
                </Link>
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
