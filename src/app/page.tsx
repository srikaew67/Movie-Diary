import { Suspense } from "react";
import Link from "next/link";
import { PlusCircle } from "lucide-react";

import { NavShell } from "@/components/nav-shell";
import { OnThisDayBanner } from "@/components/on-this-day-banner";
import { TimelineFilters } from "@/components/timeline-filters";
import { TimelineList } from "@/components/timeline-list";
import { Button } from "@/components/ui/button";
import { getTimelineEntries, parseTimelineSearchParams } from "@/lib/entries";
import { getOnThisDayEntries } from "@/lib/recap";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Home({ searchParams }: HomePageProps) {
  const resolvedSearchParams = await searchParams;
  const queryParams = parseTimelineSearchParams(resolvedSearchParams);
  const view = resolvedSearchParams.view === "list" ? "list" : "grid";
  const hasActiveFilters = Boolean(
    queryParams.q ||
      queryParams.year !== undefined ||
      queryParams.genre ||
      queryParams.minScore !== undefined ||
      queryParams.maxScore !== undefined ||
      queryParams.higherBy,
  );

  const [timeline, onThisDayEntries] = await Promise.all([
    getTimelineEntries({
      ...queryParams,
      pageSize: 20,
    }),
    getOnThisDayEntries(),
  ]);

  return (
    <NavShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              Movie Diary
            </h1>
            <p className="text-sm text-muted-foreground">
              A private cinema journal for the films we watch together.
            </p>
          </div>

          <Button asChild className="gap-2">
            <Link href="/entries/new">
              <PlusCircle className="size-4" aria-hidden="true" />
              <span>+ Log a movie</span>
            </Link>
          </Button>
        </header>

        <OnThisDayBanner entries={onThisDayEntries} />

        <Suspense fallback={null}>
          <TimelineFilters
            availableYears={timeline.availableYears}
            availableGenres={timeline.availableGenres}
          />
          <TimelineList
            entries={timeline.entries}
            page={timeline.page}
            totalPages={timeline.totalPages}
            totalCount={timeline.totalCount}
            view={view}
            hasActiveFilters={hasActiveFilters}
          />
        </Suspense>
      </div>
    </NavShell>
  );
}
