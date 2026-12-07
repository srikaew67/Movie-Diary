import { Skeleton } from "@/components/ui/skeleton";

const PLACEHOLDER_ITEMS = Array.from({ length: 4 }, (_, index) => index);

/**
 * Route-level loading skeleton for the watchlist page.
 */
export default function WatchlistLoading() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      aria-busy="true"
      className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 outline-none md:px-6"
    >
      <div role="status" className="mx-auto max-w-3xl space-y-6">
        <span className="sr-only">Loading watchlist...</span>

        <header className="space-y-2">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-9 w-40 sm:h-10 sm:w-48" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-4 w-64 sm:w-80" />
        </header>

        <section
          aria-hidden="true"
          className="rounded-xl border border-border bg-card/70 p-4"
        >
          <div className="flex gap-3">
            <Skeleton className="h-10 flex-1 rounded-md" />
            <Skeleton className="h-10 w-28 rounded-md" />
          </div>
        </section>

        <div className="space-y-4">
          {PLACEHOLDER_ITEMS.map((item) => (
            <div
              key={item}
              className="flex gap-4 rounded-xl border border-border/80 bg-card p-4"
            >
              <Skeleton className="aspect-[2/3] w-20 shrink-0 rounded-lg" />
              <div className="flex flex-1 flex-col justify-between gap-3">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-3/5" />
                  <Skeleton className="h-3.5 w-1/3" />
                  <Skeleton className="h-3.5 w-5/6" />
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-28 rounded-md" />
                  <Skeleton className="h-8 w-20 rounded-md" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
