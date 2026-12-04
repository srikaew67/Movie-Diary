import { describe, expect, it, vi } from "vitest";

import type { DiaryEntry, DiaryRatingView } from "@/lib/entries";
import {
  computeStats,
  formatTotalRuntime,
  getDiaryStatsData,
} from "@/lib/stats";

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const PARTNER_ID = "22222222-2222-4222-8222-222222222222";

interface MakeEntryOptions {
  id?: string;
  title?: string;
  year?: number | null;
  runtime_min?: number | null;
  genres?: string[];
  watched_on?: string;
  watched_where?: string | null;
  ownerScore?: number | null;
  partnerScore?: number | null;
  partnerHidden?: boolean;
  ownerHidden?: boolean;
}

function makeRating(
  entryId: string,
  userId: string,
  score: number | null,
  isHidden = false,
): DiaryRatingView {
  return {
    id: `rating-${entryId}-${userId}`,
    entry_id: entryId,
    user_id: userId,
    score: isHidden ? null : score,
    note: null,
    updated_at: "2026-12-04T20:00:00Z",
    profile: {
      id: userId,
      display_name: userId === OWNER_ID ? "Alex" : "Sam",
      avatar_url: null,
      accent_color: userId === OWNER_ID ? "#a84b2f" : "#4A7C7C",
    },
    isHidden,
  };
}

function makeDiaryEntry(options: MakeEntryOptions = {}): DiaryEntry {
  const id = options.id ?? "entry-1";
  const ratings: DiaryRatingView[] = [];

  if (options.ownerScore !== undefined && options.ownerScore !== null) {
    ratings.push(makeRating(id, OWNER_ID, options.ownerScore, options.ownerHidden));
  } else if (options.ownerHidden) {
    ratings.push({
      ...makeRating(id, OWNER_ID, 8, true),
      score: 8, // deliberately test that isHidden=true blocks leakage even if score wasn't nulled
      isHidden: true,
    });
  }

  if (options.partnerScore !== undefined && options.partnerScore !== null) {
    ratings.push(
      makeRating(id, PARTNER_ID, options.partnerScore, options.partnerHidden),
    );
  } else if (options.partnerHidden) {
    ratings.push({
      ...makeRating(id, PARTNER_ID, 9, true),
      score: 9, // deliberately test that isHidden=true blocks leakage even if score wasn't nulled
      isHidden: true,
    });
  }

  const visibleScores = ratings
    .filter((r) => !r.isHidden && r.score !== null)
    .map((r) => r.score as number);

  const averageScore =
    visibleScores.length > 0
      ? Math.round(
          (visibleScores.reduce((sum, s) => sum + s, 0) / visibleScores.length) *
            100,
        ) / 100
      : null;

  const ownerVisible = ratings.find(
    (r) => r.user_id === OWNER_ID && !r.isHidden && r.score !== null,
  );
  const partnerVisible = ratings.find(
    (r) => r.user_id === PARTNER_ID && !r.isHidden && r.score !== null,
  );

  const scoreDifference =
    ownerVisible && partnerVisible
      ? Math.round(
          Math.abs((ownerVisible.score as number) - (partnerVisible.score as number)) *
            10,
        ) / 10
      : null;

  return {
    id,
    movie_id: `movie-${id}`,
    watched_on: options.watched_on ?? "2026-12-04",
    watched_where:
      options.watched_where === undefined ? "Living room" : options.watched_where,
    occasion: null,
    shared_note: null,
    blind_rating: Boolean(options.partnerHidden || options.ownerHidden),
    created_by: OWNER_ID,
    created_at: "2026-12-04T19:00:00Z",
    updated_at: "2026-12-04T19:00:00Z",
    movie: {
      id: `movie-${id}`,
      tmdb_id: 550,
      title: options.title ?? `Film ${id}`,
      original_title: null,
      year: options.year === undefined ? 2024 : options.year,
      runtime_min:
        options.runtime_min === undefined ? 120 : options.runtime_min,
      genres: options.genres ?? ["Drama"],
      overview: null,
      poster_path: null,
      poster_storage_path: null,
      created_at: "2026-12-01T00:00:00Z",
    },
    myRating: ratings.find((r) => r.user_id === OWNER_ID) ?? null,
    partnerRating: ratings.find((r) => r.user_id === PARTNER_ID) ?? null,
    ratings,
    averageScore,
    scoreDifference,
  };
}

describe("computeStats", () => {
  it("returns clean empty state when entries array is empty", () => {
    const stats = computeStats([], OWNER_ID, PARTNER_ID);

    expect(stats).toEqual({
      totalMovies: 0,
      totalRuntimeMin: 0,
      moviesPerMonth: [],
      ownerAvg: null,
      partnerAvg: null,
      combinedAvg: null,
      tasteMatchPct: null,
      biggestDisagreements: [],
      top10Together: [],
      favoriteGenres: [],
      topPlaces: [],
    });
  });

  it("computes tasteMatchPct with |a - b| <= 1.0 boundary and ignores hidden or single-user ratings", () => {
    const entries: DiaryEntry[] = [
      // diff = 1.0 -> match
      makeDiaryEntry({ id: "1", ownerScore: 8.0, partnerScore: 7.0 }),
      // diff = 1.0 floating point (8.2 - 7.2) -> match
      makeDiaryEntry({ id: "2", ownerScore: 8.2, partnerScore: 7.2 }),
      // diff = 1.5 -> NOT a match
      makeDiaryEntry({ id: "3", ownerScore: 9.0, partnerScore: 7.5 }),
      // diff = 0.0 -> match
      makeDiaryEntry({ id: "4", ownerScore: 6.5, partnerScore: 6.5 }),
      // partner rating hidden (blind rating) -> ignored from bothRated
      makeDiaryEntry({
        id: "5",
        ownerScore: 8.0,
        partnerHidden: true,
      }),
      // single-user rating only -> ignored from bothRated
      makeDiaryEntry({ id: "6", ownerScore: 9.5, partnerScore: null }),
    ];

    const stats = computeStats(entries, OWNER_ID, PARTNER_ID);

    // 4 movies rated visibly by both; 3 match (id 1, 2, 4) -> 75%
    expect(stats.tasteMatchPct).toBe(75);
  });

  it("returns null tasteMatchPct when no movie is visibly rated by both users", () => {
    const entries: DiaryEntry[] = [
      makeDiaryEntry({ id: "1", ownerScore: 8.0, partnerHidden: true }),
      makeDiaryEntry({ id: "2", ownerScore: 7.0, partnerScore: null }),
    ];

    const stats = computeStats(entries, OWNER_ID, PARTNER_ID);
    expect(stats.tasteMatchPct).toBeNull();
  });

  it("computes ownerAvg, partnerAvg, combinedAvg properly including 0 scores and blind redaction", () => {
    const entries: DiaryEntry[] = [
      makeDiaryEntry({ id: "1", ownerScore: 0, partnerScore: 0 }),
      makeDiaryEntry({ id: "2", ownerScore: 9.0, partnerScore: 6.0 }),
      // Hidden partner score (9) must not leak into partnerAvg or combinedAvg
      makeDiaryEntry({ id: "3", ownerScore: 6.0, partnerHidden: true }),
      // Only partner rated visibly
      makeDiaryEntry({ id: "4", ownerScore: null, partnerScore: 9.0 }),
    ];

    const stats = computeStats(entries, OWNER_ID, PARTNER_ID);

    // owner scores: 0, 9.0, 6.0 -> avg 5.0
    expect(stats.ownerAvg).toBe(5);
    // partner scores: 0, 6.0, 9.0 -> avg 5.0
    expect(stats.partnerAvg).toBe(5);
    // per-entry visible averages:
    // entry 1: (0 + 0) / 2 = 0
    // entry 2: (9 + 6) / 2 = 7.5
    // entry 3: 6.0
    // entry 4: 9.0
    // mean = (0 + 7.5 + 6 + 9) / 4 = 22.5 / 4 = 5.625 -> 5.63
    expect(stats.combinedAvg).toBe(5.63);
  });

  it("handles all-zero scores without falsy bugs", () => {
    const entries: DiaryEntry[] = [
      makeDiaryEntry({ id: "1", ownerScore: 0, partnerScore: 0 }),
    ];

    const stats = computeStats(entries, OWNER_ID, PARTNER_ID);
    expect(stats.ownerAvg).toBe(0);
    expect(stats.partnerAvg).toBe(0);
    expect(stats.combinedAvg).toBe(0);
    expect(stats.tasteMatchPct).toBe(100);
    expect(stats.top10Together).toHaveLength(1);
    expect(stats.top10Together[0]?.averageScore).toBe(0);
  });

  it("orders biggestDisagreements by absDiff desc then watched_on desc, excludes ties, and caps at 5", () => {
    const entries: DiaryEntry[] = [
      makeDiaryEntry({
        id: "tie",
        title: "Same Taste",
        watched_on: "2026-12-01",
        ownerScore: 8,
        partnerScore: 8,
      }),
      makeDiaryEntry({
        id: "d1",
        title: "Smallest Diff",
        watched_on: "2026-12-02",
        ownerScore: 8,
        partnerScore: 7,
      }),
      makeDiaryEntry({
        id: "d2",
        title: "Older Tie Diff",
        watched_on: "2026-10-01",
        ownerScore: 9,
        partnerScore: 6,
      }),
      makeDiaryEntry({
        id: "d3",
        title: "Newer Tie Diff",
        watched_on: "2026-11-15",
        ownerScore: 5,
        partnerScore: 8,
      }),
      makeDiaryEntry({
        id: "d4",
        title: "Huge Gap",
        watched_on: "2026-09-10",
        ownerScore: 10,
        partnerScore: 2,
      }),
      makeDiaryEntry({
        id: "d5",
        title: "Medium Gap",
        watched_on: "2026-08-10",
        ownerScore: 8.5,
        partnerScore: 6,
      }),
      makeDiaryEntry({
        id: "d6",
        title: "Second Biggest",
        watched_on: "2026-07-10",
        ownerScore: 4,
        partnerScore: 9,
      }),
      makeDiaryEntry({
        id: "hidden",
        title: "Hidden Gap",
        watched_on: "2026-12-04",
        ownerScore: 1,
        partnerHidden: true,
      }),
    ];

    const stats = computeStats(entries, OWNER_ID, PARTNER_ID);

    expect(stats.biggestDisagreements).toHaveLength(5);
    expect(stats.biggestDisagreements.map((d) => d.entryId)).toEqual([
      "d4", // 8.0
      "d6", // 5.0
      "d3", // 3.0, 2026-11-15
      "d2", // 3.0, 2026-10-01
      "d5", // 2.5
    ]);
    expect(stats.biggestDisagreements[0]).toEqual({
      entryId: "d4",
      title: "Huge Gap",
      year: 2024,
      watchedOn: "2026-09-10",
      ownerScore: 10,
      partnerScore: 2,
      absDiff: 8,
    });
  });

  it("caps top10Together at 10 entries ordered by averageScore desc then watched_on desc", () => {
    const entries: DiaryEntry[] = Array.from({ length: 12 }, (_, idx) => {
      const score = idx === 11 ? 9.5 : Number((5 + idx * 0.4).toFixed(1));
      return makeDiaryEntry({
        id: `m-${idx + 1}`,
        title: `Movie ${idx + 1}`,
        watched_on: `2026-01-${String(idx + 1).padStart(2, "0")}`,
        ownerScore: score,
        partnerScore: score,
      });
    });

    // Add a tie at 9.5 with a newer watched_on date, plus an unrated entry
    entries.push(
      makeDiaryEntry({
        id: "newer-tie",
        title: "Newer 9.5",
        watched_on: "2026-12-01",
        ownerScore: 9.5,
        partnerScore: 9.5,
      }),
      makeDiaryEntry({
        id: "unrated",
        title: "Unrated",
        watched_on: "2026-12-03",
        ownerScore: null,
        partnerScore: null,
      }),
    );

    const stats = computeStats(entries, OWNER_ID, PARTNER_ID);

    expect(stats.top10Together).toHaveLength(10);
    expect(stats.top10Together[0]?.entryId).toBe("newer-tie");
    expect(stats.top10Together[1]?.entryId).toBe("m-12");
    expect(stats.top10Together.some((item) => item.entryId === "unrated")).toBe(
      false,
    );
  });

  it("groups moviesPerMonth chronologically using timezone-safe parseIsoDate and sums runtime", () => {
    const entries: DiaryEntry[] = [
      makeDiaryEntry({
        id: "dec",
        watched_on: "2026-12-01",
        runtime_min: 130,
      }),
      makeDiaryEntry({
        id: "jan-1",
        watched_on: "2026-01-01",
        runtime_min: 95,
      }),
      makeDiaryEntry({
        id: "jan-2",
        watched_on: "2026-01-31",
        runtime_min: null,
      }),
      makeDiaryEntry({
        id: "prev-yr",
        watched_on: "2025-11-15",
        runtime_min: 110,
      }),
    ];

    const stats = computeStats(entries, OWNER_ID, PARTNER_ID);

    expect(stats.totalMovies).toBe(4);
    expect(stats.totalRuntimeMin).toBe(335);
    expect(stats.moviesPerMonth).toEqual([
      { month: "2025-11", label: "Nov 2025", count: 1 },
      { month: "2026-01", label: "Jan 2026", count: 2 },
      { month: "2026-12", label: "Dec 2026", count: 1 },
    ]);
  });

  it("aggregates favoriteGenres by count desc then avgScore desc and topPlaces by trimmed non-empty count desc", () => {
    const entries: DiaryEntry[] = [
      makeDiaryEntry({
        id: "1",
        genres: ["Drama", "Sci-Fi", "Drama"],
        watched_where: "  Living room  ",
        ownerScore: 9,
        partnerScore: 9,
      }),
      makeDiaryEntry({
        id: "2",
        genres: ["Sci-Fi", "Comedy"],
        watched_where: "Living room",
        ownerScore: 8,
        partnerScore: 8,
      }),
      makeDiaryEntry({
        id: "3",
        genres: ["Comedy", "  ", "Thriller"],
        watched_where: "Alamo Drafthouse",
        ownerScore: 9.5,
        partnerScore: 9.5,
      }),
      makeDiaryEntry({
        id: "4",
        genres: ["Drama"],
        watched_where: "   ",
        ownerScore: 7,
        partnerScore: 7,
      }),
      makeDiaryEntry({
        id: "5",
        genres: ["Animation"],
        watched_where: null,
        ownerScore: null,
        partnerScore: null,
      }),
    ];

    const stats = computeStats(entries, OWNER_ID, PARTNER_ID);

    // Sci-Fi: 2 (avg 8.5), Comedy: 2 (avg 8.75), Drama: 2 (avg 8.0), Animation: 1 (null), Thriller: 1 (9.5)
    expect(stats.favoriteGenres).toEqual([
      { genre: "Comedy", count: 2, avgScore: 8.75 },
      { genre: "Sci-Fi", count: 2, avgScore: 8.5 },
      { genre: "Drama", count: 2, avgScore: 8 },
      { genre: "Thriller", count: 1, avgScore: 9.5 },
      { genre: "Animation", count: 1, avgScore: null },
    ]);

    expect(stats.topPlaces).toEqual([
      { place: "Living room", count: 2 },
      { place: "Alamo Drafthouse", count: 1 },
    ]);
  });
});

describe("formatTotalRuntime", () => {
  it("formats zero and positive minute totals cleanly", () => {
    expect(formatTotalRuntime(0)).toBe("0m");
    expect(formatTotalRuntime(45)).toBe("45m");
    expect(formatTotalRuntime(125)).toBe("2h 5m");
  });
});

describe("getDiaryStatsData", () => {
  it("returns null when unauthenticated", async () => {
    const mockClient = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      },
    };

    const result = await getDiaryStatsData(undefined, mockClient as never);
    expect(result).toBeNull();
  });

  it("loads entries, applies blind redaction, resolves partner, and supports optional year filtering", async () => {
    const mockEntries = [
      {
        id: "entry-2026",
        movie_id: "m-2026",
        watched_on: "2026-12-04",
        watched_where: "Couch",
        occasion: null,
        shared_note: null,
        blind_rating: true,
        created_by: OWNER_ID,
        created_at: "2026-12-04T20:00:00Z",
        updated_at: "2026-12-04T20:00:00Z",
        movie: {
          id: "m-2026",
          tmdb_id: 550,
          title: "Blind Entry",
          original_title: null,
          year: 1999,
          runtime_min: 139,
          genres: ["Drama"],
          overview: null,
          poster_path: null,
          poster_storage_path: null,
          created_at: "2026-12-01T00:00:00Z",
        },
        ratings: [
          {
            id: "r-partner-blind",
            entry_id: "entry-2026",
            user_id: PARTNER_ID,
            score: 9.5,
            note: "Secret note",
            updated_at: "2026-12-04T20:05:00Z",
            profile: {
              id: PARTNER_ID,
              display_name: "Sam",
              avatar_url: null,
              accent_color: "#2b6b73",
            },
          },
        ],
      },
      {
        id: "entry-2025",
        movie_id: "m-2025",
        watched_on: "2025-11-10",
        watched_where: "Cinema",
        occasion: null,
        shared_note: null,
        blind_rating: false,
        created_by: PARTNER_ID,
        created_at: "2025-11-10T20:00:00Z",
        updated_at: "2025-11-10T20:00:00Z",
        movie: {
          id: "m-2025",
          tmdb_id: 100,
          title: "Past Year Film",
          original_title: null,
          year: 2020,
          runtime_min: 100,
          genres: ["Comedy"],
          overview: null,
          poster_path: null,
          poster_storage_path: null,
          created_at: "2025-11-01T00:00:00Z",
        },
        ratings: [
          {
            id: "r-owner-2025",
            entry_id: "entry-2025",
            user_id: OWNER_ID,
            score: 8,
            note: null,
            updated_at: "2025-11-10T20:05:00Z",
            profile: null,
          },
          {
            id: "r-partner-2025",
            entry_id: "entry-2025",
            user_id: PARTNER_ID,
            score: 7,
            note: null,
            updated_at: "2025-11-10T20:06:00Z",
            profile: null,
          },
        ],
      },
    ];

    const mockProfiles = [
      {
        id: OWNER_ID,
        display_name: "Alex",
        avatar_url: null,
        accent_color: "#a84b2f",
      },
      {
        id: PARTNER_ID,
        display_name: "Sam",
        avatar_url: null,
        accent_color: "#2b6b73",
      },
    ];

    const entriesChain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    };
    entriesChain.order
      .mockImplementationOnce(() => entriesChain)
      .mockImplementationOnce(() =>
        Promise.resolve({ data: mockEntries, error: null }),
      );

    const profilesChain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: mockProfiles, error: null }),
    };

    const mockClient = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from: vi.fn((table: string) =>
        table === "entries" ? entriesChain : profilesChain,
      ),
    };

    const allTime = await getDiaryStatsData(undefined, mockClient as never);
    expect(allTime).not.toBeNull();
    expect(allTime?.ownerName).toBe("Alex");
    expect(allTime?.partnerName).toBe("Sam");
    expect(allTime?.partnerId).toBe(PARTNER_ID);
    expect(allTime?.availableYears).toEqual([2026, 2025]);
    expect(allTime?.stats.totalMovies).toBe(2);
    // Blind partner rating on entry-2026 (9.5) must be redacted!
    expect(allTime?.stats.partnerAvg).toBe(7);

    // Reset entriesChain mock for second call (year=2026)
    entriesChain.order
      .mockImplementationOnce(() => entriesChain)
      .mockImplementationOnce(() =>
        Promise.resolve({ data: mockEntries, error: null }),
      );

    const year2026 = await getDiaryStatsData(2026, mockClient as never);
    expect(year2026?.year).toBe(2026);
    expect(year2026?.stats.totalMovies).toBe(1);
    expect(year2026?.stats.partnerAvg).toBeNull();
  });
});
