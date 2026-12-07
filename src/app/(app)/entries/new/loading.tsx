import { Skeleton } from "@/components/ui/skeleton";

/**
 * Route-level loading skeleton for the new diary entry page.
 */
export default function NewEntryLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading new entry form"
      className="mx-auto max-w-2xl space-y-6"
    >
      <span className="sr-only">Loading new entry form...</span>

        <div className="space-y-3">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-9 w-48 sm:h-10 sm:w-56" />
          <Skeleton className="h-4 w-72 sm:w-80" />
        </div>

        <section
          aria-hidden="true"
          className="space-y-4 rounded-xl border border-border bg-card p-6"
        >
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </section>

        <section
          aria-hidden="true"
          className="space-y-5 rounded-xl border border-border bg-card p-6"
        >
          <Skeleton className="h-5 w-48" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-10 w-full rounded-md" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
          <Skeleton className="h-28 w-full rounded-md" />
          <div className="flex justify-end gap-3">
            <Skeleton className="h-10 w-24 rounded-md" />
            <Skeleton className="h-10 w-32 rounded-md" />
          </div>
      </section>
    </div>
  );
}
