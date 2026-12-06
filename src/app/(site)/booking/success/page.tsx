import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CircleCheckIcon, InfoIcon, PhoneIcon } from "lucide-react";
import { BookingDetails } from "@/components/booking/booking-details";
import { SuccessActions } from "@/components/booking/success-actions";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SALON } from "@/config/salon";
import { verifyBookingToken } from "@/lib/auth";
import { toPublicBooking } from "@/lib/booking/service";
import { getStore } from "@/lib/storage";
import { BOOKING_ID_RE } from "@/lib/validation";

export const metadata: Metadata = {
  title: "Booking received",
  alternates: { canonical: "/booking/success" },
  robots: { index: false, follow: false },
};

export default function BookingSuccessPage({ searchParams }: PageProps<"/booking/success">) {
  return (
    <div className="container-x py-10 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <Suspense fallback={<SuccessSkeleton />}>
          <SuccessContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

function SuccessSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="mx-auto size-16 rounded-full" />
      <Skeleton className="mx-auto h-9 w-2/3" />
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  );
}

function pick(v: string | string[] | undefined): string {
  return typeof v === "string" ? v : "";
}

async function SuccessContent({ searchParams }: { searchParams: PageProps<"/booking/success">["searchParams"] }) {
  const sp = await searchParams;
  const id = pick(sp.id).trim().toUpperCase();
  const token = pick(sp.k);

  if (!BOOKING_ID_RE.test(id) || !token || !verifyBookingToken(id, token)) return <InvalidLink />;

  let booking;
  try {
    booking = (await getStore().listBookings()).find((b) => b.bookingId === id);
  } catch {
    return <Unavailable id={id} />;
  }
  if (!booking) return <InvalidLink />;

  const pub = toPublicBooking(booking);
  const cancelled = pub.status === "Cancelled";

  return (
    <>
      <div className="text-center">
        <span className="bg-success/15 text-success mx-auto flex size-16 items-center justify-center rounded-full">
          <CircleCheckIcon className="size-9" aria-hidden />
        </span>
        <h1 className="display mt-5 text-3xl sm:text-4xl">{cancelled ? "Booking cancelled" : `Thank you, ${pub.firstName}!`}</h1>
        <p className="text-muted-foreground mx-auto mt-2 max-w-md">
          {cancelled
            ? "This booking is no longer active."
            : "Your appointment request is saved. Keep your booking ID - you can use it with your mobile number to check the status any time."}
        </p>
      </div>

      <div className="mt-8">
        <BookingDetails booking={pub} />
      </div>

      {!cancelled && (
        <p className="text-muted-foreground bg-muted/60 mt-4 flex items-start gap-2 rounded-xl p-3.5 text-sm">
          <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>Pay at the salon by cash or UPI. Need to change or cancel? Call or WhatsApp us on {SALON.phoneDisplay}.</span>
        </p>
      )}

      <div className="mt-8">
        <SuccessActions event={{ bookingId: pub.bookingId, services: pub.services, date: pub.date, time: pub.time, endTime: pub.endTime }} />
      </div>

      <p className="mt-8 text-center">
        <Link href="/" className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-4">
          Back to home
        </Link>
      </p>
    </>
  );
}

function InvalidLink() {
  return (
    <div className="card-surface p-8 text-center">
      <h1 className="display text-3xl">We could not open this booking</h1>
      <p className="text-muted-foreground mx-auto mt-3 max-w-md">
        This confirmation link is incomplete or has expired. If you have just booked, use your booking ID and mobile number to look it up.
      </p>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <Button asChild size="lg">
          <Link href="/track">Track my booking</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <a href={`tel:${SALON.phoneE164}`}>
            <PhoneIcon aria-hidden /> Call {SALON.phoneDisplay}
          </a>
        </Button>
      </div>
    </div>
  );
}

function Unavailable({ id }: { id: string }) {
  return (
    <div className="card-surface p-8 text-center">
      <h1 className="display text-3xl">Booking saved</h1>
      <p className="text-muted-foreground mx-auto mt-3 max-w-md">
        Your booking <strong className="text-foreground font-mono">{id}</strong> was received, but we cannot load its details right now. Please note the ID and try Track Booking in a minute.
      </p>
      <Button asChild size="lg" className="mt-6">
        <Link href={`/track?id=${encodeURIComponent(id)}`}>Track my booking</Link>
      </Button>
    </div>
  );
}
