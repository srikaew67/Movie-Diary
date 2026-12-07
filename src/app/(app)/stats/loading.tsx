import { Skeleton } from "@/components/ui/skeleton";

const SUMMARY_CARDS = Array.from({ length: 4 }, (_, index) => index);

/**
 * Route-level loading skeleton for the diary stats page.
 */
export default function StatsLoading() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      aria-busy="true"
      className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 outline-none md:px-6"
    >
      <div role="status" className="space-y-8">
        <span className="sr-only">Loading movie statistics...</span>

        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-9 w-44 sm:h-10 sm:w-56" />
            <Skeleton className="h-4 w-72 sm:w-80" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-16 rounded-md" />
            <Skeleton className="h-8 w-16 rounded-md" />
          </div>
        </header>

        <section
          aria-hidden="true"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {SUMMARY_CARDS.map((card) => (
            <div
              key={card}
              className="space-y-3 rounded-xl border border-border/90 bg-card p-5"
            >
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-3 w-32" />
            </div>
          ))}
        </section>

        <section aria-hidden="true" className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl border border-border/90 bg-card p-5">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3.5 w-56" />
            </div>
            <Skeleton className="h-64 w-full rounded-lg" />
          </div>
          <div className="space-y-4 rounded-xl border border-border/90 bg-card p-5">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3.5 w-56" />
            </div>
            <Skeleton className="h-64 w-full rounded-lg" />
          </div>
        </section>
      </div>
    </main>
  );
}
