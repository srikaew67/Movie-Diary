"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Film,
  LayoutGrid,
  List,
  PlusCircle,
} from "lucide-react";

import { EntryCard } from "@/components/entry-card";
import { Button } from "@/components/ui/button";
import { parseIsoDate } from "@/lib/date";
import type { DiaryEntry } from "@/lib/entries";
import { cn } from "@/lib/utils";

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export interface TimelineListProps {
  entries: DiaryEntry[];
  page: number;
  totalPages: number;
  totalCount?: number;
  view?: "grid" | "list";
  hasActiveFilters?: boolean;
}

interface MonthGroup {
  key: string;
  label: string;
  entries: DiaryEntry[];
}

function groupEntriesByMonth(entries: DiaryEntry[]): MonthGroup[] {
  const groups = new Map<string, MonthGroup>();

  for (const entry of entries) {
    const parts = parseIsoDate(entry.watched_on);
    const key = parts
      ? `${parts.year}-${String(parts.month).padStart(2, "0")}`
      : "unknown";
    const label = parts
      ? `${FULL_MONTHS[parts.month - 1]} ${parts.year}`
      : "Unknown Date";

    const existing = groups.get(key);
    if (existing) {
      existing.entries.push(entry);
    } else {
      groups.set(key, { key, label, entries: [entry] });
    }
  }

  return Array.from(groups.values());
}

function buildTimelineHref(
  pathname: string,
  currentParams: URLSearchParams | null,
  updates: Record<string, string | null>,
): string {
  const nextParams = new URLSearchParams(currentParams?.toString() ?? "");

  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === "") {
      nextParams.delete(key);
    } else {
      nextParams.set(key, value);
    }
  }

  const query = nextParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * Renders the paginated diary timeline grouped by Month/Year (using timezone-safe
 * calendar parsing), with a URL-synced grid/list view toggle and warm empty state.
 */
export function TimelineList({
  entries,
  page,
  totalPages,
  totalCount,
  view = "grid",
  hasActiveFilters = false,
}: TimelineListProps) {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const resolvedTotal = totalCount ?? entries.length;
  const groups = groupEntriesByMonth(entries);

  const gridHref = buildTimelineHref(pathname, searchParams, { view: "grid" });
  const listHref = buildTimelineHref(pathname, searchParams, { view: "list" });

  if (entries.length === 0) {
    if (resolvedTotal > 0 && page > 1) {
      return (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
          <Film className="size-9 text-primary/70" aria-hidden="true" />
          <h2 className="mt-4 font-heading text-2xl font-semibold tracking-tight">
            Nothing on this page
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            You&apos;ve reached beyond the last screening in your diary.
          </p>
          <Button asChild className="mt-6">
            <Link href={buildTimelineHref(pathname, searchParams, { page: "1" })}>
              Back to page 1
            </Link>
          </Button>
        </section>
      );
    }

    if (hasActiveFilters) {
      const clearFiltersHref = buildTimelineHref(pathname, searchParams, {
        q: null,
        year: null,
        genre: null,
        minScore: null,
        maxScore: null,
        higherBy: null,
        page: null,
      });

      return (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
          <Film className="size-9 text-primary/70" aria-hidden="true" />
          <h2 className="mt-4 font-heading text-2xl font-semibold tracking-tight">
            No matching movies found
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            No screenings match your active search or filters.
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link href={clearFiltersHref}>Show all movies</Link>
          </Button>
        </section>
      );
    }

    return (
      <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
        <div className="flex size-14 items-center justify-center rounded-full border border-dashed border-primary/40 bg-primary/10 text-primary">
          <Film className="size-7" aria-hidden="true" />
        </div>
        <h2 className="mt-5 font-heading text-2xl font-semibold tracking-tight">
          No movies logged yet
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Start your private cinema journal by logging the next film you watch
          together, along with where you watched it and your ratings.
        </p>
        <Button asChild className="mt-6 gap-2">
          <Link href="/entries/new">
            <PlusCircle className="size-4" aria-hidden="true" />
            <span>Log your first movie</span>
          </Link>
        </Button>
      </section>
    );
  }

  const prevHref = buildTimelineHref(pathname, searchParams, {
    page: String(Math.max(1, page - 1)),
  });
  const nextHref = buildTimelineHref(pathname, searchParams, {
    page: String(page + 1),
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground tabular-nums">
            {resolvedTotal}
          </span>{" "}
          {resolvedTotal === 1 ? "screening" : "screenings"}{" "}
          {hasActiveFilters ? "matching filters" : "logged"}
        </p>

        <div
          role="group"
          aria-label="Timeline view mode"
          className="inline-flex items-center rounded-lg border border-border bg-card p-1"
        >
          <Link
            href={gridHref}
            aria-label="Grid view"
            aria-current={view === "grid" ? "true" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              view === "grid"
                ? "bg-secondary text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <LayoutGrid className="size-3.5" aria-hidden="true" />
            <span>Grid</span>
          </Link>
          <Link
            href={listHref}
            aria-label="List view"
            aria-current={view === "list" ? "true" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              view === "list"
                ? "bg-secondary text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <List className="size-3.5" aria-hidden="true" />
            <span>List</span>
          </Link>
        </div>
      </div>

      <div className="space-y-10">
        {groups.map((group) => {
          const headingId = `timeline-group-${group.key}`;
          return (
            <section
              key={group.key}
              aria-labelledby={headingId}
              className="space-y-4"
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-dashed border-border/80 pb-2">
                <h2
                  id={headingId}
                  className="font-heading text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
                >
                  {group.label}
                </h2>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {group.entries.length}{" "}
                  {group.entries.length === 1 ? "film" : "films"}
                </span>
              </div>

              <div
                className={cn(
                  view === "list"
                    ? "flex flex-col gap-3"
                    : "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4",
                )}
              >
                {group.entries.map((entry) => (
                  <EntryCard key={entry.id} entry={entry} view={view} />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {totalPages > 1 ? (
        <nav
          aria-label="Timeline pagination"
          className="flex items-center justify-between gap-3 border-t border-border/80 pt-5"
        >
          {page > 1 ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={prevHref}>
                <ChevronLeft className="size-4" aria-hidden="true" />
                <span>Previous</span>
              </Link>
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span>Previous</span>
            </Button>
          )}

          <p className="text-sm font-medium text-muted-foreground tabular-nums">
            Page {page} of {totalPages}
          </p>

          {page < totalPages ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={nextHref}>
                <span>Next</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              <span>Next</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          )}
        </nav>
      ) : null}
    </div>
  );
}
