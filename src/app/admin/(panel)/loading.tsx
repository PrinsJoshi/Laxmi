import { Skeleton } from "@/components/ui/skeleton";

/** Shown inside the admin shell while a page loads its data, so the sidebar never disappears. */
export default function PanelLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <Skeleton className="mb-8 h-10 w-56" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="mt-8 space-y-3">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
    </div>
  );
}
