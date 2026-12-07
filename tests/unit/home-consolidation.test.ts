// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getHomeDiaryData, type RawEntryRecord } from "@/lib/entries";
import type { Database } from "@/types/database";

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const PARTNER_ID = "22222222-2222-4222-8222-222222222222";

function makeRawRow(options: {
  id: string;
  title: string;
  watched_on: string;
  blind_rating?: boolean;
  ownerScore?: number;
  partnerScore?: number;
  poster_path?: string | null;
  poster_storage_path?: string | null;
}): RawEntryRecord {
  const ratings: NonNullable<RawEntryRecord["ratings"]> = [];

  if (options.ownerScore !== undefined) {
    ratings.push({
      id: `r-owner-${options.id}`,
      entry_id: options.id,
      user_id: OWNER_ID,
      score: options.ownerScore,
      note: "My note",
      updated_at: `${options.watched_on}T20:00:00Z`,
      profile: {
        id: OWNER_ID,
        display_name: "Alex",
        avatar_url: null,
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
    watched_where: "Living room",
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
      runtime_min: 120,
      genres: ["Drama"],
      overview: null,
      poster_path: options.poster_path ?? null,
      poster_storage_path: options.poster_storage_path ?? null,
      imdb_id: null,
      tmdb_rating: null,
      created_at: `${options.watched_on}T19:00:00Z`,
    },
    ratings,
  };
}

function makeTrackingClient(
  rows: RawEntryRecord[],
  options: { authenticated?: boolean } = {},
) {
  const authenticated = options.authenticated ?? true;
  const entrySelects: string[] = [];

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
        order: vi.fn().mockResolvedValue({
          data: [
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
              accent_color: "#4A7C7C",
            },
          ],
          error: null,
        }),
      };
    }

    const chain = {
      select: vi.fn((projection: string) => {
        if (table === "entries") {
          entrySelects.push(projection);
        }
        return chain;
      }),
      order: vi.fn().mockReturnThis(),
    };
    chain.order
      .mockImplementationOnce(() => chain)
      .mockImplementationOnce(() => Promise.resolve({ data: rows, error: null }));
    return chain;
  });

  const client = {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: authenticated ? { id: OWNER_ID } : null },
        error: null,
      }),
    },
    from,
    storage: {
      from: vi.fn(() => ({ createSignedUrls })),
    },
  } as unknown as SupabaseClient<Database>;

  return { client, from, entrySelects, createSignedUrls };
}

describe("getHomeDiaryData", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("queries entries exactly once without entry_photos and redacts blind ratings for both timeline and onThisDayEntries", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0));

    const rows = [
      makeRawRow({
        id: "recent-2026",
        title: "Recent Watch",
        watched_on: "2026-12-01",
        ownerScore: 8.5,
        partnerScore: 9.0,
      }),
      makeRawRow({
        id: "otd-blind-2024",
        title: "Secret Anniversary Film",
        watched_on: "2024-12-07",
        blind_rating: true,
        partnerScore: 9.5,
        poster_path: null,
        poster_storage_path: `${OWNER_ID}/posters/secret.jpg`,
      }),
      makeRawRow({
        id: "other-2023",
        title: "Older Watch",
        watched_on: "2023-06-15",
        ownerScore: 7.5,
        partnerScore: 8.0,
      }),
    ];

    const { client, from, entrySelects, createSignedUrls } =
      makeTrackingClient(rows);

    const result = await getHomeDiaryData(
      { pageSize: 20, monthDay: "12-07" },
      client,
    );

    const entriesCalls = from.mock.calls.filter(([table]) => table === "entries");
    expect(entriesCalls).toHaveLength(1);
    expect(entrySelects).toHaveLength(1);
    expect(entrySelects[0]).not.toContain("entry_photos");

    expect(result.timeline.totalCount).toBe(3);
    expect(result.timeline.entries).toHaveLength(3);
    expect(result.onThisDayEntries).toHaveLength(1);
    expect(result.onThisDayEntries[0]?.yearsAgo).toBe(2);

    const timelineBlind = result.timeline.entries.find(
      (entry) => entry.id === "otd-blind-2024",
    );
    const otdBlind = result.onThisDayEntries[0]?.entry;

    expect(timelineBlind?.partnerRating?.isHidden).toBe(true);
    expect(timelineBlind?.partnerRating?.score).toBeNull();
    expect(timelineBlind?.partnerRating?.note).toBeNull();

    expect(otdBlind?.partnerRating?.isHidden).toBe(true);
    expect(otdBlind?.partnerRating?.score).toBeNull();
    expect(otdBlind?.partnerRating?.note).toBeNull();

    expect(otdBlind?.posterSignedUrl).toBe(
      `https://signed.example.com/${OWNER_ID}/posters/secret.jpg`,
    );
    expect(createSignedUrls).toHaveBeenCalledTimes(1);
  });

  it("signs private poster URLs on On This Day entries even when filtered out of the timeline page", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0));

    const rows = [
      makeRawRow({
        id: "recent-2026",
        title: "Recent Watch",
        watched_on: "2026-12-01",
        ownerScore: 8.0,
      }),
      makeRawRow({
        id: "otd-2024",
        title: "Prior Year Memory",
        watched_on: "2024-12-07",
        ownerScore: 9.0,
        poster_path: null,
        poster_storage_path: `${OWNER_ID}/posters/memory.jpg`,
      }),
    ];

    const { client, from, createSignedUrls } = makeTrackingClient(rows);

    const result = await getHomeDiaryData(
      { year: 2026, pageSize: 20, monthDay: "12-07" },
      client,
    );

    expect(from.mock.calls.filter(([table]) => table === "entries")).toHaveLength(1);
    expect(result.timeline.entries.map((entry) => entry.id)).toEqual([
      "recent-2026",
    ]);
    expect(result.onThisDayEntries).toHaveLength(1);
    expect(result.onThisDayEntries[0]?.entry.id).toBe("otd-2024");
    expect(result.onThisDayEntries[0]?.entry.posterSignedUrl).toBe(
      `https://signed.example.com/${OWNER_ID}/posters/memory.jpg`,
    );
    expect(createSignedUrls).toHaveBeenCalledTimes(1);
  });

  it("returns empty timeline and onThisDayEntries when unauthenticated", async () => {
    const { client, from } = makeTrackingClient([], { authenticated: false });

    const result = await getHomeDiaryData({ pageSize: 20, monthDay: "12-07" }, client);

    expect(from).not.toHaveBeenCalled();
    expect(result.timeline.entries).toEqual([]);
    expect(result.timeline.totalCount).toBe(0);
    expect(result.onThisDayEntries).toEqual([]);
  });

  it("matches entries saved with Thai genres when filtering by English genre name", async () => {
    const thaiRow = makeRawRow({
      id: "entry-thai-genre",
      title: "Thai Cached Film",
      watched_on: "2026-12-01",
      ownerScore: 8.5,
    });
    thaiRow.movie = {
      ...thaiRow.movie!,
      genres: ["ดราม่า", "โรแมนติก"],
    };

    const { client } = makeTrackingClient([thaiRow]);

    const result = await getHomeDiaryData(
      { genre: "Drama", pageSize: 20 },
      client,
    );

    expect(result.timeline.entries.map((entry) => entry.id)).toEqual([
      "entry-thai-genre",
    ]);
  });
});
