import { Suspense } from "react";
import { PlusCircle } from "lucide-react";

import { LogMovieTrigger } from "@/components/log-movie-dialog";
import { NavShell } from "@/components/nav-shell";
import { OnThisDayBanner } from "@/components/on-this-day-banner";
import { TimelineFilters } from "@/components/timeline-filters";
import { TimelineList } from "@/components/timeline-list";
import { Button } from "@/components/ui/button";
import { getHomeDiaryData, parseTimelineSearchParams } from "@/lib/entries";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { getNavShellUser } from "@/lib/nav-user";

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

  const [locale, { timeline, onThisDayEntries }, navUser] = await Promise.all([
    getServerLocale(),
    getHomeDiaryData({
      ...queryParams,
      pageSize: 20,
    }),
    getNavShellUser(),
  ]);
  const dict = getDictionary(locale);

  return (
    <NavShell initialUser={navUser}>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              {dict.home.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {dict.home.subtitle}
            </p>
          </div>

          <Button asChild className="gap-2">
            <LogMovieTrigger>
              <PlusCircle className="size-4" aria-hidden="true" />
              <span>{dict.home.logMovie}</span>
            </LogMovieTrigger>
          </Button>
        </header>

        <OnThisDayBanner entries={onThisDayEntries} locale={locale} />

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
