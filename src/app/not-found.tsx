import Link from "next/link";
import { Suspense } from "react";
import { CalendarCheckIcon, HomeIcon } from "lucide-react";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <Suspense fallback={<div className="h-16 lg:h-[4.5rem]" />}>
        <SiteHeader />
      </Suspense>
      <main id="main" className="flex-1">
        <div className="container-x section-y text-center">
          <p className="display text-copper text-7xl sm:text-8xl">404</p>
          <h1 className="display mt-4 text-3xl sm:text-4xl">This page isn&apos;t here</h1>
          <p className="text-muted-foreground mx-auto mt-3 max-w-md">The link may be old or mistyped. Let&apos;s get you back to something fresh.</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/">
                <HomeIcon aria-hidden /> Back to home
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/book">
                <CalendarCheckIcon aria-hidden /> Book appointment
              </Link>
            </Button>
          </div>
        </div>
      </main>
      <Suspense fallback={null}>
        <SiteFooter />
      </Suspense>
    </>
  );
}
