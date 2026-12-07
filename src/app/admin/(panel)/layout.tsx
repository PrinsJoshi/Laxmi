import { Suspense } from "react";
import { AdminSidebar, AdminTopbar } from "@/components/admin/admin-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/storage";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-svh">
      <div className="glass-strong hidden w-64 rounded-none border-y-0 border-l-0 lg:block" />
      <div className="flex-1 space-y-4 p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin(); // redirects to /admin/login when the session is missing or expired
  let pending = 0;
  try {
    pending = (await getStore().listBookings()).filter((b) => b.status === "Pending").length;
  } catch {
    /* the badge is optional; pages show their own storage errors */
  }
  return (
    <div className="flex min-h-svh">
      <AdminSidebar pending={pending} user={session.u} />
      <div className="min-w-0 flex-1">
        <AdminTopbar pending={pending} user={session.u} />
        <main id="main" className="mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
