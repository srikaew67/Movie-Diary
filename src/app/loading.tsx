import { Skeleton } from "@/components/ui/skeleton";

const PLACEHOLDER_CARDS = Array.from({ length: 8 }, (_, index) => index);

/**
 * Route-level loading skeleton for the diary timeline.
 */
export default function DiaryLoading() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      aria-busy="true"
      className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 outline-none md:px-6"
    >
      <div role="status" className="space-y-6">
        <span className="sr-only">Loading movie diary...</span>

        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-9 w-48 sm:h-10 sm:w-56" />
            <Skeleton className="h-4 w-72 sm:w-80" />
          </div>
          <Skeleton className="h-9 w-36 rounded-md" />
        </header>

        <section
          aria-hidden="true"
          className="rounded-xl border border-border bg-card/70 p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-9 w-full rounded-md" />
            <Skeleton className="h-9 w-full rounded-md" />
            <Skeleton className="h-9 w-full rounded-md" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
        </section>

        <div className="flex items-center justify-between border-b border-border/70 pb-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>

        <div className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-dashed border-border/80 pb-2">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-4 w-14" />
          </div>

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
                    <Skeleton className="h-5 w-12 rounded-full" />
                    <Skeleton className="h-5 w-12 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
