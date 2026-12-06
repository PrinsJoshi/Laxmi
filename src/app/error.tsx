"use client";

import { useEffect } from "react";
import { PhoneIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SALON } from "@/config/salon";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="container-x section-y flex-1 text-center">
      <h1 className="display text-3xl sm:text-4xl">Something went wrong</h1>
      <p className="text-muted-foreground mx-auto mt-3 max-w-md">
        Sorry about that - it&apos;s on our side. Please try again. If you were booking, your appointment is only confirmed once you see the confirmation page.
      </p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Button size="lg" onClick={() => retry()}>
          <RotateCcwIcon aria-hidden /> Try again
        </Button>
        <Button asChild size="lg" variant="outline">
          <a href={`tel:${SALON.phoneE164}`}>
            <PhoneIcon aria-hidden /> Call {SALON.phoneDisplay}
          </a>
        </Button>
      </div>
    </main>
  );
}
