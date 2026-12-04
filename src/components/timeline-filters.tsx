"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { RATING_MAX, RATING_MIN, RATING_STEP } from "@/lib/config";
import type { HigherByFilter } from "@/lib/entries";
import { cn } from "@/lib/utils";

export interface TimelineFiltersProps {
  availableYears: number[];
  availableGenres: string[];
}

const FILTER_PARAM_KEYS = [
  "q",
  "year",
  "genre",
  "minScore",
  "maxScore",
  "higherBy",
] as const;

const SELECT_CLASS_NAME =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

function buildFilteredTimelineUrl(
  pathname: string,
  currentParams: URLSearchParams | null,
  updates: Record<string, string | null>,
): string {
  const nextParams = new URLSearchParams(currentParams?.toString() ?? "");
  nextParams.delete("page");

  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value.trim() === "") {
      nextParams.delete(key);
    } else {
      nextParams.set(key, value.trim());
    }
  }

  const query = nextParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}

function parseScoreDraft(raw: string): string | null | undefined {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < RATING_MIN || parsed > RATING_MAX) {
    return undefined;
  }
  return String(parsed);
}

interface FilterFieldsProps {
  availableYears: number[];
  availableGenres: string[];
  currentYear: string;
  currentGenre: string;
  currentHigherBy: HigherByFilter | "";
  minScoreDraft: string;
  maxScoreDraft: string;
  onYearChange: (value: string) => void;
  onGenreChange: (value: string) => void;
  onHigherByChange: (value: string) => void;
  onMinScoreChange: (value: string) => void;
  onMinScoreBlur: () => void;
  onMaxScoreChange: (value: string) => void;
  onMaxScoreBlur: () => void;
  className?: string;
}

function FilterFields({
  availableYears,
  availableGenres,
  currentYear,
  currentGenre,
  currentHigherBy,
  minScoreDraft,
  maxScoreDraft,
  onYearChange,
  onGenreChange,
  onHigherByChange,
  onMinScoreChange,
  onMinScoreBlur,
  onMaxScoreChange,
  onMaxScoreBlur,
  className,
}: FilterFieldsProps) {
  const yearOptions = React.useMemo(() => {
    const years = new Set(availableYears);
    if (currentYear && /^\d{4}$/.test(currentYear)) {
      years.add(Number.parseInt(currentYear, 10));
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [availableYears, currentYear]);

  const genreOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const genre of availableGenres) {
      map.set(genre.toLowerCase(), genre);
    }
    if (currentGenre && !map.has(currentGenre.toLowerCase())) {
      map.set(currentGenre.toLowerCase(), currentGenre);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [availableGenres, currentGenre]);

  return (
    <div className={cn("grid gap-3", className)}>
      <div className="space-y-1.5">
        <Label htmlFor="filter-year" className="text-xs text-muted-foreground">
          Watched year
        </Label>
        <select
          id="filter-year"
          aria-label="Watched year"
          value={currentYear}
          onChange={(event) => onYearChange(event.target.value)}
          className={SELECT_CLASS_NAME}
        >
          <option value="">All years</option>
          {yearOptions.map((year) => (
            <option key={year} value={String(year)}>
              {year}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="filter-genre" className="text-xs text-muted-foreground">
          Genre
        </Label>
        <select
          id="filter-genre"
          aria-label="Genre"
          value={currentGenre}
          onChange={(event) => onGenreChange(event.target.value)}
          className={SELECT_CLASS_NAME}
        >
          <option value="">All genres</option>
          {genreOptions.map((genre) => (
            <option key={genre} value={genre}>
              {genre}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor="filter-min-score"
          className="text-xs text-muted-foreground"
        >
          Min score
        </Label>
        <Input
          id="filter-min-score"
          type="number"
          inputMode="decimal"
          min={RATING_MIN}
          max={RATING_MAX}
          step={RATING_STEP}
          placeholder="0.0"
          aria-label="Min score"
          value={minScoreDraft}
          onChange={(event) => onMinScoreChange(event.target.value)}
          onBlur={onMinScoreBlur}
          className="h-9 tabular-nums"
        />
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor="filter-max-score"
          className="text-xs text-muted-foreground"
        >
          Max score
        </Label>
        <Input
          id="filter-max-score"
          type="number"
          inputMode="decimal"
          min={RATING_MIN}
          max={RATING_MAX}
          step={RATING_STEP}
          placeholder="10.0"
          aria-label="Max score"
          value={maxScoreDraft}
          onChange={(event) => onMaxScoreChange(event.target.value)}
          onBlur={onMaxScoreBlur}
          className="h-9 tabular-nums"
        />
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor="filter-higher-by"
          className="text-xs text-muted-foreground"
        >
          Who rated higher
        </Label>
        <select
          id="filter-higher-by"
          aria-label="Who rated higher"
          value={currentHigherBy}
          onChange={(event) => onHigherByChange(event.target.value)}
          className={SELECT_CLASS_NAME}
        >
          <option value="">Anyone</option>
          <option value="me">Me</option>
          <option value="partner">Partner</option>
          <option value="tie">Tied</option>
        </select>
      </div>
    </div>
  );
}

function useDebouncedScoreParam(
  paramKey: "minScore" | "maxScore",
  urlValue: string,
  pushUpdates: (updates: Record<string, string | null>) => void,
) {
  const [draft, setDraft] = React.useState(urlValue);
  const prevUrlValueRef = React.useRef(urlValue);
  const timerRef = React.useRef<number | null>(null);
  const skipNextDebounceRef = React.useRef(false);

  const clearPendingTimer = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    if (prevUrlValueRef.current !== urlValue) {
      prevUrlValueRef.current = urlValue;
      setDraft(urlValue);
    }
  }, [urlValue]);

  React.useEffect(() => {
    if (skipNextDebounceRef.current) {
      skipNextDebounceRef.current = false;
      return;
    }

    const parsed = parseScoreDraft(draft);
    if (parsed === undefined) return;
    const nextNormalized = parsed ?? "";
    if (nextNormalized === urlValue.trim()) return;

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      pushUpdates({ [paramKey]: parsed });
    }, 200);

    return clearPendingTimer;
  }, [draft, urlValue, paramKey, pushUpdates, clearPendingTimer]);

  const commitNow = React.useCallback(() => {
    clearPendingTimer();
    const parsed = parseScoreDraft(draft);
    if (parsed === undefined) {
      skipNextDebounceRef.current = true;
      setDraft(urlValue);
      return;
    }
    const nextNormalized = parsed ?? "";
    if (nextNormalized === urlValue.trim()) {
      return;
    }
    skipNextDebounceRef.current = true;
    pushUpdates({ [paramKey]: parsed });
  }, [clearPendingTimer, draft, paramKey, pushUpdates, urlValue]);

  const reset = React.useCallback(() => {
    clearPendingTimer();
    skipNextDebounceRef.current = true;
    setDraft("");
  }, [clearPendingTimer]);

  return { draft, setDraft, commitNow, reset };
}

/**
 * URL-synced timeline search bar and multi-criteria filter controls
 * (desktop inline bar + mobile shadcn Sheet drawer) preserving `view` and resetting `page`.
 */
export function TimelineFilters({
  availableYears,
  availableGenres,
}: TimelineFiltersProps) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlQ = searchParams?.get("q") ?? "";
  const urlYear = searchParams?.get("year") ?? "";
  const urlGenre = searchParams?.get("genre") ?? "";
  const urlMinScore = searchParams?.get("minScore") ?? "";
  const urlMaxScore = searchParams?.get("maxScore") ?? "";
  const rawHigherBy = searchParams?.get("higherBy") ?? "";
  const urlHigherBy: HigherByFilter | "" =
    rawHigherBy === "me" || rawHigherBy === "partner" || rawHigherBy === "tie"
      ? rawHigherBy
      : "";

  const [isSheetOpen, setIsSheetOpen] = React.useState(false);
  const [searchText, setSearchText] = React.useState(urlQ);

  const prevUrlQRef = React.useRef(urlQ);
  const searchTimerRef = React.useRef<number | null>(null);
  const skipNextSearchDebounceRef = React.useRef(false);

  React.useEffect(() => {
    if (prevUrlQRef.current !== urlQ) {
      prevUrlQRef.current = urlQ;
      setSearchText(urlQ);
    }
  }, [urlQ]);

  const pushUpdates = React.useCallback(
    (updates: Record<string, string | null>) => {
      const nextUrl = buildFilteredTimelineUrl(pathname, searchParams, updates);
      router.push(nextUrl);
    },
    [pathname, router, searchParams],
  );

  const minScoreState = useDebouncedScoreParam(
    "minScore",
    urlMinScore,
    pushUpdates,
  );
  const maxScoreState = useDebouncedScoreParam(
    "maxScore",
    urlMaxScore,
    pushUpdates,
  );

  // Debounce title search updates so typing filters smoothly without excessive navigations.
  React.useEffect(() => {
    if (skipNextSearchDebounceRef.current) {
      skipNextSearchDebounceRef.current = false;
      return;
    }

    const trimmedDraft = searchText.trim();
    const trimmedUrl = urlQ.trim();
    if (trimmedDraft === trimmedUrl) {
      return;
    }

    searchTimerRef.current = window.setTimeout(() => {
      searchTimerRef.current = null;
      pushUpdates({ q: trimmedDraft || null });
    }, 200);

    return () => {
      if (searchTimerRef.current !== null) {
        window.clearTimeout(searchTimerRef.current);
        searchTimerRef.current = null;
      }
    };
  }, [searchText, urlQ, pushUpdates]);

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    skipNextSearchDebounceRef.current = true;
    const trimmed = searchText.trim();
    pushUpdates({ q: trimmed || null });
  };

  const handleClearFilters = () => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    skipNextSearchDebounceRef.current = true;
    setSearchText("");
    minScoreState.reset();
    maxScoreState.reset();
    const clearUpdates: Record<string, null> = {};
    for (const key of FILTER_PARAM_KEYS) {
      clearUpdates[key] = null;
    }
    pushUpdates(clearUpdates);
  };

  const drawerActiveCount = [
    urlYear,
    urlGenre,
    urlMinScore,
    urlMaxScore,
    urlHigherBy,
  ].filter((value) => value.trim() !== "").length;

  const hasActiveFilters =
    urlQ.trim() !== "" || drawerActiveCount > 0;

  const sharedFieldProps: Omit<FilterFieldsProps, "className"> = {
    availableYears,
    availableGenres,
    currentYear: urlYear,
    currentGenre: urlGenre,
    currentHigherBy: urlHigherBy,
    minScoreDraft: minScoreState.draft,
    maxScoreDraft: maxScoreState.draft,
    onYearChange: (value) => pushUpdates({ year: value || null }),
    onGenreChange: (value) => pushUpdates({ genre: value || null }),
    onHigherByChange: (value) => pushUpdates({ higherBy: value || null }),
    onMinScoreChange: minScoreState.setDraft,
    onMinScoreBlur: minScoreState.commitNow,
    onMaxScoreChange: maxScoreState.setDraft,
    onMaxScoreBlur: maxScoreState.commitNow,
  };

  return (
    <section
      aria-label="Timeline search and filters"
      className="space-y-3 rounded-2xl border border-border/80 bg-card/70 p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <form
          onSubmit={handleSearchSubmit}
          className="relative min-w-[200px] flex-1"
          role="search"
        >
          <Label htmlFor="timeline-search" className="sr-only">
            Search movies
          </Label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="timeline-search"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search movies by title..."
            aria-label="Search movies"
            className="h-9 pl-9"
          />
        </form>

        <div className="flex items-center gap-2">
          <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 md:hidden"
              >
                <SlidersHorizontal className="size-4" aria-hidden="true" />
                <span>Filters</span>
                {drawerActiveCount > 0 ? (
                  <Badge variant="secondary" className="ml-0.5 px-1.5 text-xs">
                    {drawerActiveCount}
                  </Badge>
                ) : null}
              </Button>
            </SheetTrigger>

            <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl">
              <SheetHeader>
                <SheetTitle>Filter diary</SheetTitle>
                <SheetDescription>
                  Narrow screenings by watch year, genre, score range, or who
                  rated higher.
                </SheetDescription>
              </SheetHeader>

              <div className="px-4 pb-2">
                <FilterFields {...sharedFieldProps} className="grid-cols-1 sm:grid-cols-2" />
              </div>

              <SheetFooter>
                <SheetClose asChild>
                  <Button type="button" className="w-full">
                    Done
                  </Button>
                </SheetClose>
              </SheetFooter>
            </SheetContent>
          </Sheet>

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="h-9 gap-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
              <span>Clear filters</span>
            </Button>
          ) : null}
        </div>
      </div>

      {!isSheetOpen ? (
        <div className="hidden md:block">
          <FilterFields
            {...sharedFieldProps}
            className="grid-cols-5"
          />
        </div>
      ) : null}
    </section>
  );
}
