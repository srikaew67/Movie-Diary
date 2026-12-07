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

    expect(JSON.stringify(dict)).not.toContain("Co-viewer");
    const updatedValues = [
      dict.home.logMovie,
      dict.home.noEntriesFilteredDesc,
      dict.entryDetail.noSharedNote,
      dict.entryDetail.noPhotosAdded,
      dict.entryForm.step2Title,
      dict.entryForm.sharedNotePlaceholder,
      dict.entryForm.step3Desc,
      dict.stats.monthlyRhythm,
      dict.stats.favoritePlaces,
      dict.stats.emptyDesc,
      dict.recap.subtitle(2026),
      dict.recap.firstScreening,
      dict.recap.lastScreening,
      dict.recap.screenings(1),
      dict.recap.screenings(2),
    ];
    for (const value of updatedValues) {
      expect(value).not.toMatch(/screening/i);
    }
  });

  it("formats watched date and month/year headers in English without shifting days", () => {
    expect(formatWatchedDate("2026-12-04", "en")).toBe("Dec 4, 2026");
    expect(formatMonthYearLabel(2026, 12, "en")).toBe("December 2026");
  });
});
