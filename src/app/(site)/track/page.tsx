import type { Metadata } from "next";
import { Suspense } from "react";
import { TrackForm } from "@/components/booking/track-form";
import { Skeleton } from "@/components/ui/skeleton";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Track Your Booking",
  description: "Check the status of your appointment at Laxmi Hair Art Salon with your booking ID and mobile number.",
  path: "/track",
  noindex: true,
});

export default function TrackPage() {
  return (
    <div className="container-x py-10 sm:py-16">
      <header className="mx-auto mb-8 max-w-xl text-center">
        <p className="eyebrow">Your appointment</p>
        <h1 className="display mt-2 text-3xl sm:text-4xl">Track your booking</h1>
        <p className="text-muted-foreground mt-3">Enter the booking ID from your confirmation and the mobile number you booked with.</p>
      </header>
      <Suspense fallback={<Skeleton className="mx-auto h-72 max-w-xl rounded-2xl" />}>
        <TrackForm />
      </Suspense>
    </div>
  );
}
