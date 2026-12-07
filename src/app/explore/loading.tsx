import { Skeleton } from "@/components/ui/skeleton";

const PLACEHOLDER_CARDS = Array.from({ length: 8 }, (_, index) => index);

/**
 * Route-level loading skeleton for the explore movies page.
 */
export default function ExploreLoading() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      aria-busy="true"
      className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 outline-none md:px-6"
    >
      <div role="status" className="space-y-6">
        <span className="sr-only">Loading explore movies...</span>

        <header className="space-y-2">
          <Skeleton className="h-9 w-48 sm:h-10 sm:w-56" />
          <Skeleton className="h-4 w-72 sm:w-96" />
        </header>

        <section
          aria-hidden="true"
          className="space-y-3 rounded-xl border border-border bg-card/70 p-4"
        >
          <Skeleton className="h-10 w-full rounded-md" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-28 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
        </section>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {PLACEHOLDER_CARDS.map((card) => (
            <div
              key={card}
              className="overflow-hidden rounded-xl border border-border/80 bg-card"
            >
              <Skeleton className="aspect-[2/3] w-full rounded-none" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-3 w-2/5" />
                <div className="flex gap-2 pt-1">
                  <Skeleton className="h-7 flex-1 rounded-md" />
                  <Skeleton className="h-7 w-16 rounded-md" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
