import { Skeleton } from "@/components/ui/skeleton";

/**
 * Route-level loading skeleton for an individual diary entry detail page.
 */
export default function EntryDetailLoading() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      aria-busy="true"
      className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 outline-none md:px-6"
    >
      <div role="status" className="space-y-8">
        <span className="sr-only">Loading movie entry...</span>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-5 w-28" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-28 rounded-md" />
            <Skeleton className="h-8 w-24 rounded-md" />
            <Skeleton className="h-8 w-20 rounded-md" />
          </div>
        </div>

        {/* Hero Poster + Metadata Skeleton */}
        <section className="grid gap-6 rounded-2xl border border-border/90 bg-card p-5 shadow-xs md:grid-cols-[220px_1fr] md:p-7">
          <div className="mx-auto w-44 md:mx-0 md:w-full">
            <Skeleton className="aspect-[2/3] w-full rounded-xl" />
          </div>

          <div className="flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>

              <div className="space-y-2">
                <Skeleton className="h-9 w-2/3 sm:h-10" />
                <Skeleton className="h-4 w-40" />
              </div>

              <div className="space-y-1.5 pt-1">
                <Skeleton className="h-4 w-full max-w-2xl" />
                <Skeleton className="h-4 w-5/6 max-w-xl" />
                <Skeleton className="h-4 w-3/4 max-w-lg" />
              </div>
            </div>

            <div className="grid gap-3 rounded-xl border border-dashed border-border bg-background/70 p-3.5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-28" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-24" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-24" />
              </div>
            </div>
          </div>
        </section>

        {/* Rating Cards Skeleton */}
        <section aria-hidden="true" className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-3 rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="size-2.5 rounded-full" />
            </div>
            <Skeleton className="h-9 w-20" />
          </div>
          <div className="space-y-3 rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="size-2.5 rounded-full" />
            </div>
            <Skeleton className="h-9 w-20" />
          </div>
          <div className="space-y-3 rounded-xl border border-border bg-card p-5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-3 w-28" />
          </div>
        </section>
      </div>
    </main>
  );
}
