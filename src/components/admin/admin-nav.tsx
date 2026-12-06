"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CalendarDaysIcon,
  ClockIcon,
  ExternalLinkIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MenuIcon,
  MessageCircleIcon,
  ScissorsIcon,
  ScrollTextIcon,
  UsersIcon,
} from "lucide-react";
import { logoutAction } from "@/app/admin/actions";
import { LogoMark } from "@/components/site/logo";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SALON } from "@/config/salon";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboardIcon, exact: true },
  { href: "/admin/bookings", label: "Bookings", icon: CalendarDaysIcon, badge: true },
  { href: "/admin/services", label: "Services & prices", icon: ScissorsIcon },
  { href: "/admin/staff", label: "Staff", icon: UsersIcon },
  { href: "/admin/hours", label: "Hours & rules", icon: ClockIcon },
  { href: "/admin/whatsapp", label: "WhatsApp", icon: MessageCircleIcon },
  { href: "/admin/logs", label: "Notification logs", icon: ScrollTextIcon },
] as const;

function NavList({ pending, onNavigate }: { pending: number; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {ITEMS.map((it) => {
        const active = "exact" in it && it.exact ? pathname === it.href : pathname.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
              active ? "bg-primary text-primary-foreground" : "text-foreground/80 hover:bg-secondary hover:text-foreground"
            )}
          >
            <it.icon className="size-[1.15rem]" aria-hidden />
            <span className="flex-1">{it.label}</span>
            {"badge" in it && it.badge && pending > 0 && (
              <span className={cn("min-w-6 rounded-full px-2 py-0.5 text-center text-xs font-semibold", active ? "bg-primary-foreground/20" : "bg-copper/20 text-copper-text")}>{pending}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarFooter() {
  return (
    <div className="mt-auto space-y-1 pt-6">
      <Button asChild variant="ghost" className="w-full justify-start">
        <Link href="/" target="_blank">
          <ExternalLinkIcon aria-hidden /> View website
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="w-full justify-start"
        onClick={async () => {
          await logoutAction();
          // Deliberate full page load (not router.push): Cache Components keeps previous routes in memory,
          // and after signing out no admin screen may survive there.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/admin/login");
        }}
      >
        <LogOutIcon aria-hidden /> Sign out
      </Button>
    </div>
  );
}

export function AdminSidebar({ pending, user }: { pending: number; user: string }) {
  return (
    <aside className="bg-sidebar border-sidebar-border sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r p-4 lg:flex">
      <div className="mb-6 flex items-center gap-3 px-2 pt-1">
        <LogoMark size={40} />
        <div className="min-w-0">
          <p className="display truncate text-lg leading-tight">{SALON.shortName} admin</p>
          <p className="text-muted-foreground truncate text-xs">{user}</p>
        </div>
        <ThemeToggle className="ml-auto" />
      </div>
      <NavList pending={pending} />
      <SidebarFooter />
    </aside>
  );
}

export function AdminTopbar({ pending, user }: { pending: number; user: string }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="bg-background/90 border-hairline sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-3 backdrop-blur-md lg:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Open menu">
            <MenuIcon className="size-5" aria-hidden />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="bg-sidebar flex w-72 flex-col p-4">
          <SheetHeader className="p-0">
            <SheetTitle className="display text-xl">{SALON.shortName} admin</SheetTitle>
            <SheetDescription>{user}</SheetDescription>
          </SheetHeader>
          <div className="mt-4">
            <NavList pending={pending} onNavigate={() => setOpen(false)} />
          </div>
          <SidebarFooter />
        </SheetContent>
      </Sheet>
      <LogoMark size={32} />
      <span className="display text-lg">{SALON.shortName} admin</span>
      {pending > 0 && (
        <Link href="/admin/bookings?status=Pending" className="bg-copper/20 text-copper-text ml-auto rounded-full px-3 py-1 text-xs font-semibold">
          {pending} pending
        </Link>
      )}
      <ThemeToggle className={pending > 0 ? "" : "ml-auto"} />
    </header>
  );
}
