// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

import {
  getEntryById,
  getHomeDiaryData,
  getTimelineEntries,
} from "@/lib/entries/queries";
import {
  getEntriesForYear,
  getOnThisDayEntries,
  getYearlyRecap,
  isValidRecapYear,
} from "@/lib/recap";
import { getDiaryStatsData, formatTotalRuntime } from "@/lib/stats";
import type { Database } from "@/types/database";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const ENTRY_ID = "33333333-3333-4333-8333-333333333333";

describe("entries queries & stats RPC error / edge branches", () => {
  it("handles unauthenticated calls, invalid UUID, and RPC errors cleanly", async () => {
    const unauthClient = {
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: null }, error: null }),
      },
    } as unknown as SupabaseClient<Database>;

    const emptyHome = await getHomeDiaryData({}, unauthClient);
    expect(emptyHome.timeline.entries).toEqual([]);
    expect(emptyHome.onThisDayEntries).toEqual([]);

    const emptyTimeline = await getTimelineEntries({}, unauthClient);
    expect(emptyTimeline.entries).toEqual([]);

    expect(await getEntryById("not-a-uuid", unauthClient)).toBeNull();
    expect(await getEntryById(ENTRY_ID, unauthClient)).toBeNull();
    expect(await getDiaryStatsData(undefined, unauthClient)).toBeNull();
    expect(await getYearlyRecap(2026, unauthClient)).toBeNull();
    expect(await getOnThisDayEntries(undefined, unauthClient)).toEqual([]);
    expect(await getEntriesForYear(2026, unauthClient)).toEqual([]);
    expect(isValidRecapYear(1800)).toBe(false);
    expect(isValidRecapYear(2026)).toBe(true);
    expect(isValidRecapYear(2101)).toBe(false);
    expect(isValidRecapYear(Number.NaN)).toBe(false);

    const rpcErrClient = {
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: USER_ID } }, error: null }),
      },
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { message: "RPC exploded", code: "XX000" },
      }),
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: null,
              error: { message: "entry select fail" },
            }),
          })),
        })),
      })),
    } as unknown as SupabaseClient<Database>;

    await expect(getHomeDiaryData({}, rpcErrClient)).rejects.toThrow(
      /RPC exploded/,
    );
    await expect(getEntryById(ENTRY_ID, rpcErrClient)).rejects.toThrow(
      /entry select fail/,
    );
    await expect(getDiaryStatsData(undefined, rpcErrClient)).rejects.toThrow(
      /RPC exploded/,
    );
  });

  it("formats edge runtime values cleanly", () => {
    expect(formatTotalRuntime(0)).toBe("0m");
    expect(formatTotalRuntime(-10)).toBe("0m");
    expect(formatTotalRuntime(45)).toBe("45m");
    expect(formatTotalRuntime(120)).toBe("2h 0m");
    expect(formatTotalRuntime(135)).toBe("2h 15m");
  });

  it("parses full RPC payloads for getHomeDiaryData and getDiaryStatsData", async () => {
    const partnerId = "22222222-2222-4222-8222-222222222222";
    const rpc = vi.fn(async (fn: string) => {
      if (fn === "get_timeline_page_data") {
        return {
          data: {
            totalCount: 1,
            page: 1,
            pageSize: 20,
            totalPages: 1,
            availableYears: [2026],
            availableGenres: ["Drama"],
            entries: [
              {
                id: ENTRY_ID,
                movie_id: "m1",
                watched_on: "2026-12-04",
                watched_where: "Home",
                occasion: null,
                shared_note: null,
                blind_rating: true,
                created_by: USER_ID,
                created_at: "2026-12-04T00:00:00Z",
                updated_at: "2026-12-04T00:00:00Z",
                movie: {
                  id: "m1",
                  tmdb_id: 550,
                  media_type: "movie",
                  title: "Fight Club",
                  original_title: null,
                  year: 1999,
                  runtime_min: 139,
                  genres: ["Drama"],
                  overview: null,
                  poster_path: "/p.jpg",
                  poster_storage_path: null,
                  imdb_id: null,
                  tmdb_rating: 8.4,
                  created_at: "2026-12-04T00:00:00Z",
                },
                ratings: [
                  {
                    id: "r1",
                    entry_id: ENTRY_ID,
                    user_id: USER_ID,
                    score: 4.5,
                    note: "Great",
                    updated_at: "2026-12-04T00:00:00Z",
                    isHidden: false,
                    profile: {
                      id: USER_ID,
                      display_name: "Owner",
                      avatar_url: null,
                      accent_color: "#a84b2f",
                    },
                  },
                  {
                    id: "r2",
                    entry_id: ENTRY_ID,
                    user_id: partnerId,
                    score: null,
                    note: null,
                    updated_at: "2026-12-04T00:00:00Z",
                    isHidden: true,
                    profile: null,
                  },
                ],
                averageScore: 4.5,
                scoreDifference: null,
              },
            ],
            onThisDayEntries: [],
          },
          error: null,
        };
      }
      if (fn === "get_diary_stats_summary") {
        return {
          data: {
            availableYears: [2026, 2025],
            partnerId,
            stats: {
              totalMovies: 2,
              totalRuntimeMin: 240,
              ownerAvg: 4.5,
              partnerAvg: 4.0,
              combinedAvg: 4.25,
              tasteMatchPct: 90,
              moviesPerMonth: [{ month: "2026-12", label: "Dec", count: 2 }],
              biggestDisagreements: [
                {
                  entryId: ENTRY_ID,
                  title: "Fight Club",
                  year: 1999,
                  watchedOn: "2026-12-04",
                  ownerScore: 4.5,
                  partnerScore: 3.0,
                  absDiff: 1.5,
                },
              ],
              top10Together: [
                {
                  entryId: ENTRY_ID,
                  title: "Fight Club",
                  year: 1999,
                  watchedOn: "2026-12-04",
                  averageScore: 4.25,
                  ownerScore: 4.5,
                  partnerScore: 4.0,
                },
              ],
              favoriteGenres: [{ genre: "Drama", count: 2, avgScore: 4.25 }],
              topPlaces: [{ place: "Home", count: 2 }],
            },
          },
          error: null,
        };
      }
      return { data: null, error: null };
    });

    const okClient = {
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: USER_ID } }, error: null }),
      },
      rpc,
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn().mockResolvedValue({
            data: [
              {
                id: USER_ID,
                display_name: "Owner",
                avatar_url: null,
                accent_color: "#a84b2f",
              },
              {
                id: partnerId,
                display_name: "Partner",
                avatar_url: null,
                accent_color: "#4A7C7C",
              },
            ],
            error: null,
          }),
        })),
      })),
    } as unknown as SupabaseClient<Database>;

    const home = await getHomeDiaryData(
      { q: "fight", year: 2026, genre: "Drama", minScore: 3, maxScore: 5 },
      okClient,
    );
    expect(home.timeline.totalCount).toBe(1);
    expect(home.timeline.entries[0]?.ratings[1]?.isHidden).toBe(true);

    const stats = await getDiaryStatsData(2026, okClient);
    expect(stats?.stats.totalMovies).toBe(2);
    expect(stats?.stats.topPlaces).toEqual([{ place: "Home", count: 2 }]);
    expect(stats?.stats.biggestDisagreements).toHaveLength(1);
    expect(stats?.stats.top10Together).toHaveLength(1);
  });
});
