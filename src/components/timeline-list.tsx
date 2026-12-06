"use client";

import { useState, type MouseEvent } from "react";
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
import { useI18n } from "@/components/i18n-provider";
import { LogMovieTrigger } from "@/components/log-movie-dialog";
import { Button } from "@/components/ui/button";
import { formatMonthYearLabel, parseIsoDate } from "@/lib/date";
import type { DiaryEntry } from "@/lib/entries";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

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

function groupEntriesByMonth(
  entries: DiaryEntry[],
  locale: Locale,
  unknownDateLabel: string,
): MonthGroup[] {
  const groups = new Map<string, MonthGroup>();

  for (const entry of entries) {
    const parts = parseIsoDate(entry.watched_on);
    const key = parts
      ? `${parts.year}-${String(parts.month).padStart(2, "0")}`
      : "unknown";
    const label = parts
      ? formatMonthYearLabel(parts.year, parts.month, locale)
      : unknownDateLabel;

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
  const { locale, dict } = useI18n();
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const urlViewParam = searchParams?.get("view");
  const syncedView: "grid" | "list" =
    urlViewParam === "list" ? "list" : urlViewParam === "grid" ? "grid" : view;

  const [prevSyncedView, setPrevSyncedView] = useState<"grid" | "list">(syncedView);
  const [activeView, setActiveView] = useState<"grid" | "list">(syncedView);

  if (syncedView !== prevSyncedView) {
    setPrevSyncedView(syncedView);
    setActiveView(syncedView);
  }

  const resolvedTotal = totalCount ?? entries.length;
  const groups = groupEntriesByMonth(entries, locale, dict.home.unknownDate);

  const gridHref = buildTimelineHref(pathname, searchParams, { view: "grid" });
  const listHref = buildTimelineHref(pathname, searchParams, { view: "list" });

  function handleViewToggle(
    event: MouseEvent<HTMLAnchorElement>,
    nextView: "grid" | "list",
    nextHref: string,
  ) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    setActiveView(nextView);

    if (typeof window !== "undefined") {
      window.history.replaceState(window.history.state, "", nextHref);
    }
  }

  if (entries.length === 0) {
    if (resolvedTotal > 0 && page > 1) {
      return (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
          <Film className="size-9 text-primary/70" aria-hidden="true" />
          <h2 className="mt-4 font-heading text-2xl font-semibold tracking-tight">
            {locale === "th" ? "ไม่มีข้อมูลในหน้านี้" : "Nothing on this page"}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {locale === "th"
              ? "คุณเลื่อนเกินหน้าสุดท้ายของบันทึกแล้ว"
              : "You've reached beyond the last screening in your diary."}
          </p>
          <Button asChild className="mt-6">
            <Link href={buildTimelineHref(pathname, searchParams, { page: "1" })}>
              {locale === "th" ? "กลับไปหน้า 1" : "Back to page 1"}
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
            {dict.home.noEntriesFilteredTitle}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {dict.home.noEntriesFilteredDesc}
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link href={clearFiltersHref}>
              {locale === "th" ? "แสดงหนังทั้งหมด" : "Show all movies"}
            </Link>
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
          {dict.home.noEntriesEmptyTitle}
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          {dict.home.noEntriesEmptyDesc}
        </p>
        <Button asChild className="mt-6 gap-2">
          <LogMovieTrigger>
            <PlusCircle className="size-4" aria-hidden="true" />
            <span>{dict.home.emptyCta}</span>
          </LogMovieTrigger>
        </Button>
      </section>
    );
  }

  const prevHref = buildTimelineHref(pathname, searchParams, {
    page: String(Math.max(1, page - 1)),
    view: activeView,
  });
  const nextHref = buildTimelineHref(pathname, searchParams, {
    page: String(page + 1),
    view: activeView,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
        <p className="text-sm text-muted-foreground">
          {dict.home.showingFilms(entries.length, resolvedTotal)}
        </p>

        <div
          role="group"
          aria-label="Timeline view mode"
          className="inline-flex items-center rounded-lg border border-border bg-card p-1"
        >
          <Link
            href={gridHref}
            onClick={(event) => handleViewToggle(event, "grid", gridHref)}
            aria-label={dict.home.gridView}
            aria-current={activeView === "grid" ? "true" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              activeView === "grid"
                ? "bg-secondary text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <LayoutGrid className="size-3.5" aria-hidden="true" />
            <span>{locale === "th" ? "ตาราง" : "Grid"}</span>
          </Link>
          <Link
            href={listHref}
            onClick={(event) => handleViewToggle(event, "list", listHref)}
            aria-label={dict.home.listView}
            aria-current={activeView === "list" ? "true" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              activeView === "list"
                ? "bg-secondary text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <List className="size-3.5" aria-hidden="true" />
            <span>{locale === "th" ? "รายการ" : "List"}</span>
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
                  {locale === "th"
                    ? `${group.entries.length} เรื่อง`
                    : `${group.entries.length} ${group.entries.length === 1 ? "film" : "films"}`}
                </span>
              </div>

              <div
                className={cn(
                  activeView === "list"
                    ? "flex flex-col gap-3"
                    : "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4",
                )}
              >
                {group.entries.map((entry) => (
                  <EntryCard key={entry.id} entry={entry} view={activeView} />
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
                <span>{dict.home.previous}</span>
              </Link>
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span>{dict.home.previous}</span>
            </Button>
          )}

          <p className="text-sm font-medium text-muted-foreground tabular-nums">
            {dict.home.pageOf(page, totalPages)}
          </p>

          {page < totalPages ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={nextHref}>
                <span>{dict.home.next}</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              <span>{dict.home.next}</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          )}
        </nav>
      ) : null}
    </div>
  );
}
