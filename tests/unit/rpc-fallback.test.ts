// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getHomeDiaryData,
  getTimelineEntries,
  type DiaryEntry,
  type RawEntryRecord,
} from "@/lib/entries";
import {
  getDiaryStatsData,
  loadStatsAndScopedEntries,
  type DiaryStats,
} from "@/lib/stats";
import type { Database } from "@/types/database";

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const PARTNER_ID = "22222222-2222-4222-8222-222222222222";

const PROFILES = [
  {
    id: OWNER_ID,
    display_name: "Alex",
    avatar_url: `${OWNER_ID}/avatars/alex.png`,
    accent_color: "#a84b2f",
  },
  {
    id: PARTNER_ID,
    display_name: "Sam",
    avatar_url: null,
    accent_color: "#4A7C7C",
  },
];

function makeRawRow(options: {
  id: string;
  title: string;
  watched_on: string;
  blind_rating?: boolean;
  ownerScore?: number;
  partnerScore?: number;
  genres?: string[];
  runtime_min?: number | null;
  watched_where?: string | null;
  poster_storage_path?: string | null;
}): RawEntryRecord {
  const ratings: NonNullable<RawEntryRecord["ratings"]> = [];

  if (options.ownerScore !== undefined) {
    ratings.push({
      id: `r-owner-${options.id}`,
      entry_id: options.id,
      user_id: OWNER_ID,
      score: options.ownerScore,
      note: "Owner note",
      updated_at: `${options.watched_on}T20:00:00Z`,
      profile: {
        id: OWNER_ID,
        display_name: "Alex",
        avatar_url: `${OWNER_ID}/avatars/alex.png`,
        accent_color: "#a84b2f",
      },
    });
  }

  if (options.partnerScore !== undefined) {
    ratings.push({
      id: `r-partner-${options.id}`,
      entry_id: options.id,
      user_id: PARTNER_ID,
      score: options.partnerScore,
      note: "Secret partner note",
      updated_at: `${options.watched_on}T20:05:00Z`,
      profile: {
        id: PARTNER_ID,
        display_name: "Sam",
        avatar_url: null,
        accent_color: "#4A7C7C",
      },
    });
  }

  return {
    id: options.id,
    movie_id: `movie-${options.id}`,
    watched_on: options.watched_on,
    watched_where:
      options.watched_where === undefined ? "Living room" : options.watched_where,
    occasion: null,
    shared_note: null,
    blind_rating: Boolean(options.blind_rating),
    created_by: OWNER_ID,
    created_at: `${options.watched_on}T19:00:00Z`,
    updated_at: `${options.watched_on}T19:00:00Z`,
    movie: {
      id: `movie-${options.id}`,
      tmdb_id: 550,
      media_type: "movie",
      title: options.title,
      original_title: null,
      year: 2024,
      runtime_min: options.runtime_min === undefined ? 120 : options.runtime_min,
      genres: options.genres ?? ["Drama"],
      overview: null,
      poster_path: null,
      poster_storage_path: options.poster_storage_path ?? null,
      imdb_id: null,
      tmdb_rating: null,
      created_at: `${options.watched_on}T19:00:00Z`,
    },
    ratings,
  };
}

function makeRpcDiaryEntry(options: {
  id: string;
  title: string;
  watched_on: string;
  poster_storage_path?: string | null;
  blind_rating?: boolean;
}): DiaryEntry {
  return {
    id: options.id,
    movie_id: `movie-${options.id}`,
    watched_on: options.watched_on,
    watched_where: "Cinema",
    occasion: null,
    shared_note: null,
    blind_rating: Boolean(options.blind_rating),
    created_by: OWNER_ID,
    created_at: `${options.watched_on}T19:00:00Z`,
    updated_at: `${options.watched_on}T19:00:00Z`,
    movie: {
      id: `movie-${options.id}`,
      tmdb_id: 550,
      media_type: "movie",
      title: options.title,
      original_title: null,
      year: 2024,
      runtime_min: 115,
      genres: ["Drama"],
      overview: null,
      poster_path: null,
      poster_storage_path: options.poster_storage_path ?? null,
      imdb_id: null,
      tmdb_rating: null,
      created_at: `${options.watched_on}T19:00:00Z`,
    },
    myRating: {
      id: `r-owner-${options.id}`,
      entry_id: options.id,
      user_id: OWNER_ID,
      score: 4.5,
      note: "Great",
      updated_at: `${options.watched_on}T20:00:00Z`,
      profile: {
        id: OWNER_ID,
        display_name: "Alex",
        avatar_url: `${OWNER_ID}/avatars/alex.png`,
        accent_color: "#a84b2f",
      },
      isHidden: false,
    },
    partnerRating: options.blind_rating
      ? {
          id: `r-partner-${options.id}`,
          entry_id: options.id,
          user_id: PARTNER_ID,
          score: null,
          note: null,
          updated_at: `${options.watched_on}T20:05:00Z`,
          profile: {
            id: PARTNER_ID,
            display_name: "Sam",
            avatar_url: null,
            accent_color: "#4A7C7C",
          },
          isHidden: true,
        }
      : null,
    ratings: [],
    averageScore: 4.5,
    scoreDifference: null,
    photos: [],
    posterSignedUrl: null,
  };
}

describe("RPC integration and Cloud-safe PGRST202/42883 fallback", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("getHomeDiaryData uses get_timeline_page_data RPC, skips entries query, and signs media only for returned entries", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0));

    const timelineEntry = makeRpcDiaryEntry({
      id: "page-1",
      title: "Page Film",
      watched_on: "2026-12-01",
      poster_storage_path: `${OWNER_ID}/posters/page-1.jpg`,
    });
    const otdEntry = makeRpcDiaryEntry({
      id: "otd-2024",
      title: "Anniversary Film",
      watched_on: "2024-12-07",
      poster_storage_path: `${OWNER_ID}/posters/otd-2024.jpg`,
      blind_rating: true,
    });

    const rpc = vi.fn().mockResolvedValue({
      data: {
        entries: [timelineEntry],
        totalCount: 15,
        page: 1,
        pageSize: 20,
        totalPages: 1,
        currentUserId: OWNER_ID,
        availableYears: [2026, 2024],
        availableGenres: ["Drama"],
        onThisDayEntries: [{ entry: otdEntry, yearsAgo: 2 }],
      },
      error: null,
    });

    const createSignedUrls = vi.fn(async (paths: string[]) => ({
      data: paths.map((path) => ({
        path,
        signedUrl: `https://signed.example.com/${path}`,
        error: null,
      })),
      error: null,
    }));

    const from = vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: PROFILES, error: null }),
        };
      }
      throw new Error(`Unexpected table query: ${table}`);
    });

    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      rpc,
      from,
      storage: {
        from: vi.fn(() => ({ createSignedUrls })),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await getHomeDiaryData(
      { q: "Page", year: 2026, page: 1, pageSize: 20, monthDay: "12-07" },
      client,
    );

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("get_timeline_page_data", {
      p_q: "Page",
      p_year: 2026,
      p_genre: null,
      p_min_score: null,
      p_max_score: null,
      p_page: 1,
      p_page_size: 20,
      p_month_day: "2026-12-07",
    });

    // Must not query public.entries when RPC succeeds
    expect(from.mock.calls.filter(([table]) => table === "entries")).toHaveLength(
      0,
    );

    expect(result.timeline.totalCount).toBe(15);
    expect(result.timeline.availableYears).toEqual([2026, 2024]);
    expect(result.timeline.entries[0]?.posterSignedUrl).toBe(
      `https://signed.example.com/${OWNER_ID}/posters/page-1.jpg`,
    );
    expect(result.timeline.entries[0]?.ownerProfile?.display_name).toBe("Alex");
    expect(result.timeline.entries[0]?.partnerProfile?.display_name).toBe(
      "Sam",
    );

    expect(result.onThisDayEntries).toHaveLength(1);
    expect(result.onThisDayEntries[0]?.yearsAgo).toBe(2);
    expect(result.onThisDayEntries[0]?.entry.posterSignedUrl).toBe(
      `https://signed.example.com/${OWNER_ID}/posters/otd-2024.jpg`,
    );

    // Signed URLs called once for profiles avatar and once for returned entries posters
    const signedPathCalls = createSignedUrls.mock.calls.flatMap(
      ([paths]) => paths,
    );
    expect(signedPathCalls).toContain(`${OWNER_ID}/posters/page-1.jpg`);
    expect(signedPathCalls).toContain(`${OWNER_ID}/posters/otd-2024.jpg`);
  });

  it("getTimelineEntries uses get_timeline_page_data RPC with p_month_day null", async () => {
    const entry = makeRpcDiaryEntry({
      id: "t-1",
      title: "Timeline Film",
      watched_on: "2026-11-01",
    });

    const rpc = vi.fn().mockResolvedValue({
      data: {
        entries: [entry],
        totalCount: 1,
        page: 1,
        pageSize: 20,
        totalPages: 1,
        currentUserId: OWNER_ID,
        availableYears: [2026],
        availableGenres: ["Drama"],
        onThisDayEntries: [],
      },
      error: null,
    });

    const from = vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: PROFILES, error: null }),
        };
      }
      throw new Error(`Unexpected table query: ${table}`);
    });

    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      rpc,
      from,
      storage: {
        from: vi.fn(() => ({
          createSignedUrls: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await getTimelineEntries({ genre: "Drama" }, client);

    expect(rpc).toHaveBeenCalledWith("get_timeline_page_data", {
      p_q: null,
      p_year: null,
      p_genre: "Drama",
      p_min_score: null,
      p_max_score: null,
      p_page: 1,
      p_page_size: 20,
      p_month_day: null,
    });
    expect(result.entries).toHaveLength(1);
    expect(result.availableGenres).toEqual(["Drama"]);
  });

  it("getHomeDiaryData transparently falls back to TypeScript query + redaction on PGRST202 and 42883", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0));

    const rows = [
      makeRawRow({
        id: "blind-1",
        title: "Blind Fallback Film",
        watched_on: "2024-12-07",
        blind_rating: true,
        partnerScore: 4.5,
      }),
      makeRawRow({
        id: "normal-1",
        title: "Visible Film",
        watched_on: "2026-12-01",
        ownerScore: 4.0,
        partnerScore: 3.5,
      }),
    ];

    for (const rpcError of [
      {
        code: "PGRST202",
        message: "Could not find the function public.get_timeline_page_data",
      },
      {
        code: "42883",
        message: "function public.get_timeline_page_data() does not exist",
      },
    ]) {
      const rpc = vi.fn().mockResolvedValue({ data: null, error: rpcError });
      const from = vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: PROFILES, error: null }),
          };
        }
        const chain = {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
        };
        chain.order
          .mockImplementationOnce(() => chain)
          .mockImplementationOnce(() =>
            Promise.resolve({ data: rows, error: null }),
          );
        return chain;
      });

      const client = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: OWNER_ID } },
            error: null,
          }),
        },
        rpc,
        from,
        storage: {
          from: vi.fn(() => ({
            createSignedUrls: vi
              .fn()
              .mockResolvedValue({ data: [], error: null }),
          })),
        },
      } as unknown as SupabaseClient<Database>;

      const result = await getHomeDiaryData({ monthDay: "12-07" }, client);

      expect(rpc).toHaveBeenCalledTimes(1);
      expect(
        from.mock.calls.filter(([table]) => table === "entries"),
      ).toHaveLength(1);
      expect(result.timeline.totalCount).toBe(2);
      expect(result.onThisDayEntries).toHaveLength(1);
      expect(result.onThisDayEntries[0]?.entry.partnerRating?.isHidden).toBe(
        true,
      );
      expect(result.onThisDayEntries[0]?.entry.partnerRating?.score).toBeNull();
    }
  });

  it("getDiaryStatsData uses get_diary_stats_summary RPC with zero entries table queries and exact DiaryStats contract", async () => {
    const rpcStats: DiaryStats = {
      totalMovies: 4,
      totalRuntimeMin: 480,
      moviesPerMonth: [{ month: "2026-12", label: "Dec 2026", count: 4 }],
      ownerAvg: 4.25,
      partnerAvg: 4.0,
      combinedAvg: 4.13,
      tasteMatchPct: 75,
      biggestDisagreements: [],
      top10Together: [],
      favoriteGenres: [{ genre: "Drama", count: 4, avgScore: 4.13 }],
      topPlaces: [{ place: "Cinema", count: 4 }],
    };

    const rpc = vi.fn().mockResolvedValue({
      data: {
        availableYears: [2026, 2025],
        partnerId: PARTNER_ID,
        stats: {
          ...rpcStats,
          totalRewatches: 99, // Verify any stray field is stripped
        },
      },
      error: null,
    });

    const from = vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: PROFILES, error: null }),
        };
      }
      throw new Error(`Unexpected full-table entries query on ${table}`);
    });

    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      rpc,
      from,
      storage: {
        from: vi.fn(() => ({
          createSignedUrls: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await getDiaryStatsData(undefined, client);

    expect(rpc).toHaveBeenCalledWith("get_diary_stats_summary", {
      p_year: null,
      p_partner_id: null,
    });
    expect(from.mock.calls.filter(([table]) => table === "entries")).toHaveLength(
      0,
    );
    expect(result).not.toBeNull();
    expect(result?.ownerName).toBe("Alex");
    expect(result?.partnerName).toBe("Sam");
    expect(result?.availableYears).toEqual([2026, 2025]);
    expect(result?.stats).toEqual(rpcStats);
    expect(Object.keys(result!.stats).sort()).toEqual([
      "biggestDisagreements",
      "combinedAvg",
      "favoriteGenres",
      "moviesPerMonth",
      "ownerAvg",
      "partnerAvg",
      "tasteMatchPct",
      "top10Together",
      "topPlaces",
      "totalMovies",
      "totalRuntimeMin",
    ]);
  });

  it("loadStatsAndScopedEntries scopes entries fetch to the requested year when RPC succeeds", async () => {
    const rpcStats: DiaryStats = {
      totalMovies: 1,
      totalRuntimeMin: 120,
      moviesPerMonth: [{ month: "2026-12", label: "Dec 2026", count: 1 }],
      ownerAvg: 4.0,
      partnerAvg: 3.5,
      combinedAvg: 3.75,
      tasteMatchPct: 100,
      biggestDisagreements: [],
      top10Together: [],
      favoriteGenres: [{ genre: "Drama", count: 1, avgScore: 3.75 }],
      topPlaces: [{ place: "Living room", count: 1 }],
    };

    const row2026 = makeRawRow({
      id: "entry-2026",
      title: "Year Scoped Film",
      watched_on: "2026-12-01",
      ownerScore: 4.0,
      partnerScore: 3.5,
    });

    const rpc = vi.fn().mockResolvedValue({
      data: {
        availableYears: [2026, 2025],
        partnerId: PARTNER_ID,
        stats: rpcStats,
      },
      error: null,
    });

    const entriesChain = {
      select: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    };
    entriesChain.order
      .mockImplementationOnce(() => entriesChain)
      .mockImplementationOnce(() =>
        Promise.resolve({ data: [row2026], error: null }),
      );

    const from = vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: PROFILES, error: null }),
        };
      }
      return entriesChain;
    });

    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      rpc,
      from,
      storage: {
        from: vi.fn(() => ({
          createSignedUrls: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
      },
    } as unknown as SupabaseClient<Database>;

    const loaded = await loadStatsAndScopedEntries(2026, client);

    expect(rpc).toHaveBeenCalledWith("get_diary_stats_summary", {
      p_year: 2026,
      p_partner_id: null,
    });
    expect(entriesChain.gte).toHaveBeenCalledWith("watched_on", "2026-01-01");
    expect(entriesChain.lte).toHaveBeenCalledWith("watched_on", "2026-12-31");
    expect(loaded?.statsData.availableYears).toEqual([2026, 2025]);
    expect(loaded?.scopedEntries.map((entry) => entry.id)).toEqual([
      "entry-2026",
    ]);
  });

  it("getDiaryStatsData transparently falls back to computeStats on PGRST202", async () => {
    const rawRows = [
      makeRawRow({
        id: "e-2026",
        title: "Blind Entry",
        watched_on: "2026-12-04",
        blind_rating: true,
        partnerScore: 4.5,
      }),
      makeRawRow({
        id: "e-2025",
        title: "Past Entry",
        watched_on: "2025-11-10",
        ownerScore: 4.0,
        partnerScore: 3.5,
      }),
    ];

    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: {
        code: "PGRST202",
        message: "Could not find the function public.get_diary_stats_summary",
      },
    });

    const entriesChain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    };
    entriesChain.order
      .mockImplementationOnce(() => entriesChain)
      .mockImplementationOnce(() =>
        Promise.resolve({ data: rawRows, error: null }),
      );

    const from = vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: PROFILES, error: null }),
        };
      }
      return entriesChain;
    });

    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      rpc,
      from,
      storage: {
        from: vi.fn(() => ({
          createSignedUrls: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await getDiaryStatsData(undefined, client);

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(result?.stats.totalMovies).toBe(2);
    expect(result?.stats.partnerAvg).toBe(3.5);
    expect(result?.availableYears).toEqual([2026, 2025]);
  });

  it("passes p_month_day null when monthDay is invalid and falls back on schema-cache message without code", async () => {
    const rawRows = [
      makeRawRow({
        id: "e-1",
        title: "Valid Film",
        watched_on: "2026-12-01",
        ownerScore: 4.0,
      }),
    ];

    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: {
        message: "Could not find the function public.get_timeline_page_data in schema cache",
      },
    });

    const entriesChain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    };
    entriesChain.order
      .mockImplementationOnce(() => entriesChain)
      .mockImplementationOnce(() =>
        Promise.resolve({ data: rawRows, error: null }),
      );

    const from = vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: PROFILES, error: null }),
        };
      }
      return entriesChain;
    });

    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      rpc,
      from,
      storage: {
        from: vi.fn(() => ({
          createSignedUrls: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await getHomeDiaryData({ monthDay: "02-30" }, client);

    expect(rpc).toHaveBeenCalledWith(
      "get_timeline_page_data",
      expect.objectContaining({ p_month_day: null }),
    );
    expect(result.timeline.totalCount).toBe(1);
    expect(result.onThisDayEntries).toEqual([]);
  });

  it("throws when RPC fails with a non-missing database error", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: {
        code: "42501",
        message: "permission denied for table entries",
      },
    });

    const from = vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: PROFILES, error: null }),
        };
      }
      throw new Error(`Unexpected table query: ${table}`);
    });

    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      rpc,
      from,
      storage: {
        from: vi.fn(() => ({
          createSignedUrls: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
      },
    } as unknown as SupabaseClient<Database>;

    await expect(getHomeDiaryData({}, client)).rejects.toThrow(
      /permission denied/i,
    );
    await expect(getDiaryStatsData(undefined, client)).rejects.toThrow(
      /permission denied/i,
    );
  });
});
