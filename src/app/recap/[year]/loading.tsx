import { Skeleton } from "@/components/ui/skeleton";

const SUMMARY_CARDS = Array.from({ length: 4 }, (_, index) => index);

/**
 * Route-level loading skeleton for the yearly recap page.
 */
export default function YearlyRecapLoading() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      aria-busy="true"
      className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 outline-none md:px-6"
    >
      <div role="status" className="space-y-8">
        <span className="sr-only">Loading yearly recap...</span>

        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Skeleton className="h-8 w-36 rounded-md" />
            <div className="flex gap-2">
              <Skeleton className="h-8 w-16 rounded-md" />
              <Skeleton className="h-8 w-16 rounded-md" />
            </div>
          </div>

          <div className="space-y-2">
            <Skeleton className="h-5 w-28 rounded-full" />
            <Skeleton className="h-10 w-56 sm:w-72" />
            <Skeleton className="h-4 w-72 sm:w-96" />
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
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-3 w-32" />
            </div>
          ))}
        </section>

        <section aria-hidden="true" className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </section>

        <section
          aria-hidden="true"
          className="space-y-4 rounded-xl border border-border/90 bg-card p-5"
        >
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </section>
      </div>
    </main>
  );
}
