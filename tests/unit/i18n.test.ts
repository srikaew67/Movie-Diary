import { describe, expect, it } from "vitest";

import { formatMonthYearLabel, formatWatchedDate } from "@/lib/date";
import { getDictionary, normalizeLocale } from "@/lib/i18n";

describe("i18n dictionary & date formatting", () => {
  it("normalizes any locale input to 'en'", () => {
    expect(normalizeLocale("th")).toBe("en");
    expect(normalizeLocale("TH")).toBe("en");
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("fr")).toBe("en");
    expect(normalizeLocale(undefined)).toBe("en");
  });

  it("provides non-empty English dictionary sections", () => {
    const en = getDictionary("en");

    expect(en.nav.diary).toBe("Diary");
    expect(en.entryDetail.synopsis).toBe("Synopsis");
  });

  it("uses warm romantic memory-book copy and centralized keys", () => {
    const dict = getDictionary("en");

    expect(dict.home.logMovie).toBe("Save a memory");
    expect(dict.home.emptyCta).toBe("Save your first memory");
    expect(dict.home.onThisDaySubtitle).toBe(
      "Memories from this date in years past",
    );
    expect(dict.entryDetail.coViewerFallback).toBe("Partner");
    expect(dict.entryDetail.logRewatch).toBe("Save a rewatch");
    expect(dict.entryDetail.addSharedMemory).toBe("Add one");
    expect(dict.entryDetail.managePhotos).toBe("Manage photos");
    expect(dict.entryForm.step2Title).toBe("2. Memory details");
    expect(dict.explore.logMovie).toBe("Save memory");
    expect(dict.explore.subtitle).toBe(
      "Browse trending films, series, theater releases, and genres — add to Watchlist or save a memory in one tap.",
    );

    expect(dict.watchlist.addFormTitle).toBe("Add to watchlist");
    expect(dict.watchlist.enterManually).toBe("Enter manually");
    expect(dict.watchlist.searchTmdb).toBe("Search TMDB");
    expect(dict.stats.monthsChartEmpty.length).toBeGreaterThan(0);
    expect(dict.stats.genresChartEmpty.length).toBeGreaterThan(0);
    expect(dict.stats.topTogetherEmpty.length).toBeGreaterThan(0);
    expect(dict.stats.disagreementsEmpty.length).toBeGreaterThan(0);
    expect(dict.recap.emptyTitle(2026)).toContain("2026");
    expect(dict.recap.emptyDesc(2026)).toContain("2026");
    expect(dict.recap.backToAllTimeStats).toBe("Back to all-time stats");
    expect(dict.recap.topTogetherEmpty(2026)).toContain("2026");
    expect(dict.recap.disagreementsEmpty(2026)).toContain("2026");

    const collectStringOutputs = (node: unknown): string[] => {
      if (typeof node === "string") {
        return [node];
      }
      if (typeof node === "function") {
        const fn = node as (a: unknown, b: unknown) => unknown;
        const samples = [fn(1, 2), fn(2026, 5)];
        return samples.filter((v): v is string => typeof v === "string");
      }
      if (node && typeof node === "object") {
        return Object.values(node).flatMap(collectStringOutputs);
      }
      return [];
    };

    const allStringOutputs = collectStringOutputs(dict);
    expect(allStringOutputs.length).toBeGreaterThan(50);
    for (const value of allStringOutputs) {
      expect(value).not.toMatch(/screening/i);
      expect(value).not.toMatch(/co-viewer/i);
    }
  });

  it("formats watched date and month/year headers in English without shifting days", () => {
    expect(formatWatchedDate("2026-12-04", "en")).toBe("Dec 4, 2026");
    expect(formatMonthYearLabel(2026, 12, "en")).toBe("December 2026");
  });
});
