import { describe, expect, it } from "vitest";

import { COPY } from "@/lib/copy";
import { formatMonthYearLabel, formatWatchedDate } from "@/lib/date";

describe("COPY dictionary & date formatting", () => {
  it("provides non-empty English COPY sections", () => {
    expect(COPY.nav.diary).toBe("Diary");
    expect(COPY.entryDetail.synopsis).toBe("Synopsis");
  });

  it("uses warm romantic memory-book copy and centralized keys", () => {
    expect(COPY.home.logMovie).toBe("Save a memory");
    expect(COPY.home.emptyCta).toBe("Save your first memory");
    expect(COPY.home.onThisDaySubtitle).toBe(
      "Memories from this date in years past",
    );
    expect(COPY.entryDetail.coViewerFallback).toBe("Partner");
    expect(COPY.entryDetail.logRewatch).toBe("Save a rewatch");
    expect(COPY.entryDetail.addSharedMemory).toBe("Add one");
    expect(COPY.entryDetail.managePhotos).toBe("Manage photos");
    expect(COPY.entryForm.step2Title).toBe("2. Your rating (optional)");
    expect(COPY.explore.logMovie).toBe("Save memory");
    expect(COPY.explore.subtitle).toBe(
      "Browse trending films, series, theater releases, and genres — add to Watchlist or save a memory in one tap.",
    );

    expect(COPY.watchlist.addFormTitle).toBe("Add to watchlist");
    expect(COPY.watchlist.enterManually).toBe("Enter manually");
    expect(COPY.watchlist.searchTmdb).toBe("Search TMDB");
    expect(COPY.stats.monthsChartEmpty.length).toBeGreaterThan(0);
    expect(COPY.stats.genresChartEmpty.length).toBeGreaterThan(0);
    expect(COPY.stats.topTogetherEmpty.length).toBeGreaterThan(0);
    expect(COPY.stats.disagreementsEmpty.length).toBeGreaterThan(0);
    expect(COPY.recap.emptyTitle(2026)).toContain("2026");
    expect(COPY.recap.emptyDesc(2026)).toContain("2026");
    expect(COPY.recap.backToAllTimeStats).toBe("Back to all-time stats");
    expect(COPY.recap.topTogetherEmpty(2026)).toContain("2026");
    expect(COPY.recap.disagreementsEmpty(2026)).toContain("2026");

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

    const allStringOutputs = collectStringOutputs(COPY);
    expect(allStringOutputs.length).toBeGreaterThan(50);
    for (const value of allStringOutputs) {
      expect(value).not.toMatch(/screening/i);
      expect(value).not.toMatch(/co-viewer/i);
    }
  });

  it("formats watched date and month/year headers in English without shifting days", () => {
    expect(formatWatchedDate("2026-12-04", "en")).toBe("Dec 4, 2026");
    expect(formatMonthYearLabel(2026, 12, "en")).toBe("December 2026");
    expect(formatWatchedDate("2026-12-04")).toBe("Dec 4, 2026");
    expect(formatMonthYearLabel(2026, 12)).toBe("December 2026");
  });
});
