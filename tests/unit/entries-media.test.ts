// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import { getEntryById, getTimelineEntries } from "@/lib/entries";
import type { Database } from "@/types/database";

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const ENTRY_ID = "33333333-3333-4333-8333-333333333333";
const MOVIE_ID = "44444444-4444-4444-8444-444444444444";

describe("entries signed media URL resolution", () => {
  it("getEntryById signs entry_photos and manual poster_storage_path server-side", async () => {
    const rawEntry = {
      id: ENTRY_ID,
      movie_id: MOVIE_ID,
      watched_on: "2026-12-04",
      watched_where: "Living room",
      occasion: null,
      shared_note: null,
      blind_rating: false,
      created_by: OWNER_ID,
      created_at: "2026-12-04T20:00:00.000Z",
      updated_at: "2026-12-04T20:00:00.000Z",
      movie: {
        id: MOVIE_ID,
        tmdb_id: null,
        title: "Manual Indie Film",
        original_title: null,
        year: 2024,
        runtime_min: 95,
        genres: ["Drama"],
        overview: null,
        poster_path: null,
        poster_storage_path: `${OWNER_ID}/posters/indie.jpg`,
        created_at: "2026-12-04T20:00:00.000Z",
      },
      ratings: [],
      entry_photos: [
        {
          id: "99999999-9999-4999-8999-999999999991",
          entry_id: ENTRY_ID,
          storage_path: `${OWNER_ID}/entries/snack.png`,
          caption: "Popcorn",
          created_at: "2026-12-04T20:05:00.000Z",
        },
      ],
    };

    const createSignedUrls = vi.fn().mockResolvedValue({
      data: [
        {
          path: `${OWNER_ID}/posters/indie.jpg`,
          signedUrl: "https://supabase.test/sign/indie.jpg",
          error: null,
        },
        {
          path: `${OWNER_ID}/entries/snack.png`,
          signedUrl: "https://supabase.test/sign/snack.png",
          error: null,
        },
      ],
      error: null,
    });

    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: rawEntry,
              error: null,
            }),
          })),
        })),
      })),
      storage: {
        from: vi.fn(() => ({ createSignedUrls })),
      },
    } as unknown as SupabaseClient<Database>;

    const entry = await getEntryById(ENTRY_ID, client);

    expect(createSignedUrls).toHaveBeenCalledWith(
      [`${OWNER_ID}/posters/indie.jpg`, `${OWNER_ID}/entries/snack.png`],
      3600,
    );
    expect(entry?.posterSignedUrl).toBe(
      "https://supabase.test/sign/indie.jpg",
    );
    expect(entry?.photos).toEqual([
      expect.objectContaining({
        storage_path: `${OWNER_ID}/entries/snack.png`,
        caption: "Popcorn",
        signedUrl: "https://supabase.test/sign/snack.png",
      }),
    ]);
  });

  it("getTimelineEntries signs manual movie poster_storage_path when poster_path is null", async () => {
    const rows = [
      {
        id: ENTRY_ID,
        movie_id: MOVIE_ID,
        watched_on: "2026-12-04",
        watched_where: null,
        occasion: null,
        shared_note: null,
        blind_rating: false,
        created_by: OWNER_ID,
        created_at: "2026-12-04T20:00:00.000Z",
        updated_at: "2026-12-04T20:00:00.000Z",
        movie: {
          id: MOVIE_ID,
          tmdb_id: null,
          title: "Manual Poster Film",
          original_title: null,
          year: 2024,
          runtime_min: 100,
          genres: ["Drama"],
          overview: null,
          poster_path: null,
          poster_storage_path: `${OWNER_ID}/posters/manual.webp`,
          created_at: "2026-12-04T20:00:00.000Z",
        },
        ratings: [],
        entry_photos: [],
      },
    ];

    const createSignedUrls = vi.fn().mockResolvedValue({
      data: [
        {
          path: `${OWNER_ID}/posters/manual.webp`,
          signedUrl: "https://supabase.test/sign/manual.webp",
          error: null,
        },
      ],
      error: null,
    });

    const orderCreatedAt = vi.fn().mockResolvedValue({ data: rows, error: null });
    const orderWatchedOn = vi.fn(() => ({ order: orderCreatedAt }));

    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: OWNER_ID } },
          error: null,
        }),
      },
      from: vi.fn(() => ({
        select: vi.fn(() => ({ order: orderWatchedOn })),
      })),
      storage: {
        from: vi.fn(() => ({ createSignedUrls })),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await getTimelineEntries({}, client);

    expect(createSignedUrls).toHaveBeenCalledWith(
      [`${OWNER_ID}/posters/manual.webp`],
      3600,
    );
    expect(result.entries[0]?.posterSignedUrl).toBe(
      "https://supabase.test/sign/manual.webp",
    );
  });
});
