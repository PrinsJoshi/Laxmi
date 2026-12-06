"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CalendarCheckIcon, MenuIcon, PhoneIcon } from "lucide-react";
import { NAV_LINKS, SALON, whatsappLink } from "@/config/salon";
import { WhatsAppIcon } from "@/components/icons";
import { LogoMark, Wordmark } from "@/components/site/logo";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = NAV_LINKS.filter((l) => l.href !== "/book");
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="bg-background/85 border-hairline sticky top-0 z-40 border-b backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <div className="container-x flex h-16 items-center justify-between gap-3 lg:h-[4.5rem]">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${SALON.name} - home`}>
          <LogoMark size={44} />
          <Wordmark />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={cn(
                "hover:text-foreground rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                isActive(l.href) ? "text-foreground bg-secondary" : "text-muted-foreground"
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <Button asChild size="lg" className="hidden h-11 sm:inline-flex lg:h-11">
            <Link href="/book">
              <CalendarCheckIcon aria-hidden /> Book Appointment
            </Link>
          </Button>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <MenuIcon className="size-6" aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[min(88vw,22rem)] gap-0 p-0">
              <SheetHeader className="border-hairline border-b p-5 text-left">
                <SheetTitle className="flex items-center gap-2.5">
                  <LogoMark size={40} />
                  <Wordmark />
                </SheetTitle>
                <SheetDescription className="sr-only">Site navigation</SheetDescription>
              </SheetHeader>
              <nav className="flex flex-col gap-1 p-3" aria-label="Mobile">
                {NAV_LINKS.map((l) => (
                  <SheetClose asChild key={l.href}>
                    <Link
                      href={l.href}
                      className={cn(
                        "rounded-xl px-4 py-3.5 text-base font-medium transition-colors",
                        isActive(l.href) ? "bg-secondary text-foreground" : "text-foreground/80 hover:bg-secondary/70"
                      )}
                    >
                      {l.label}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
              <div className="border-hairline mt-auto flex flex-col gap-2.5 border-t p-5">
                <SheetClose asChild>
                  <Button asChild size="lg" className="w-full">
                    <Link href="/book">
                      <CalendarCheckIcon aria-hidden /> Book Appointment
                    </Link>
                  </Button>
                </SheetClose>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button asChild variant="outline" size="lg">
                    <a href={`tel:${SALON.phoneE164}`}>
                      <PhoneIcon aria-hidden /> Call
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <a href={whatsappLink("Hi! I would like to know more about your services.")} target="_blank" rel="noopener noreferrer">
                      <WhatsAppIcon className="size-4" /> WhatsApp
                    </a>
                  </Button>
                </div>
                <p className="text-muted-foreground pt-1 text-center text-xs">{SALON.phoneDisplay} · {SALON.payment}</p>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
