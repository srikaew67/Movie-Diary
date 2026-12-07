import { Skeleton } from "@/components/ui/skeleton";

/**
 * Route-level loading skeleton for the settings page.
 */
export default function SettingsLoading() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      aria-busy="true"
      className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 outline-none md:px-6"
    >
      <div role="status" className="mx-auto max-w-3xl space-y-6">
        <span className="sr-only">Loading settings...</span>

        <header className="space-y-2">
          <Skeleton className="h-9 w-36 sm:h-10 sm:w-44" />
          <Skeleton className="h-4 w-72 sm:w-80" />
        </header>

        <Skeleton className="h-10 w-56 rounded-lg" />

        <section
          aria-hidden="true"
          className="space-y-6 rounded-xl border border-border bg-card p-6"
        >
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-64" />
          </div>

          <div className="flex items-center gap-4">
            <Skeleton className="size-16 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-9 w-32 rounded-md" />
              <Skeleton className="h-3 w-44" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-full rounded-md" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-10 w-full rounded-md" />
            </div>
          </div>

          <Skeleton className="h-9 w-28 rounded-md" />
        </section>

        <section
          aria-hidden="true"
          className="space-y-4 rounded-xl border border-border bg-card p-6"
        >
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-4 w-60" />
          </div>
          <Skeleton className="h-10 w-full max-w-md rounded-md" />
          <Skeleton className="h-10 w-full max-w-md rounded-md" />
        </section>
      </div>
    </main>
  );
}
