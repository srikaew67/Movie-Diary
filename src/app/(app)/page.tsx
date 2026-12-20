import { Suspense } from "react";
import { PlusCircle } from "lucide-react";

import { EntryDialogProvider } from "@/components/entry-dialog";
import { EntryDetail } from "./entries/[id]/_components/entry-detail";
import EntryDetailLoading from "./entries/[id]/loading";
import { LogMovieTrigger } from "@/components/log-movie-dialog";
import { OnThisDayBanner } from "@/components/on-this-day-banner";
import { TimelineFilters } from "@/components/timeline-filters";
import { TimelineList } from "@/components/timeline-list";
import { Button } from "@/components/ui/button";
import { COPY } from "@/lib/copy";
import { getHomeDiaryData, parseTimelineSearchParams } from "@/lib/entries";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Home({ searchParams }: HomePageProps) {
  const resolvedSearchParams = await searchParams;
  const queryParams = parseTimelineSearchParams(resolvedSearchParams);
  const hasActiveFilters = Boolean(
    queryParams.q ||
    queryParams.year !== undefined ||
    queryParams.genre ||
    queryParams.minScore !== undefined ||
    queryParams.maxScore !== undefined,
  );

  const { timeline, onThisDayEntries } = await getHomeDiaryData({
    ...queryParams,
    pageSize: 20,
  });

  const id = resolvedSearchParams.entry;
  const detail =
    typeof id === "string" && id ? (
      <Suspense key={id} fallback={<EntryDetailLoading />}>
        <EntryDetail id={id} inDialog />
      </Suspense>
    ) : null;

  return (
    <EntryDialogProvider detail={detail}>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              {COPY.home.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {COPY.home.subtitle}
            </p>
          </div>

          <Button asChild className="gap-2">
            <LogMovieTrigger>
              <PlusCircle className="size-4" aria-hidden="true" />
              <span>{COPY.home.logMovie}</span>
            </LogMovieTrigger>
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
            hasActiveFilters={hasActiveFilters}
          />
        </Suspense>
      </div>
    </EntryDialogProvider>
  );
}
