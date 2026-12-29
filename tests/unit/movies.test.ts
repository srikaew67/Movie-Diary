// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

import { upsertCachedMovie } from "@/lib/movies";
import type { Database } from "@/types/database";

function makeClient(handlers: {
  maybeSingle?: ReturnType<typeof vi.fn>;
  upsertSingle?: ReturnType<typeof vi.fn>;
  insertSingle?: ReturnType<typeof vi.fn>;
}) {
  return {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: handlers.maybeSingle ?? vi.fn(),
          })),
        })),
      })),
      upsert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: handlers.upsertSingle ?? vi.fn(),
        })),
      })),
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: handlers.insertSingle ?? vi.fn(),
        })),
      })),
    })),
  } as unknown as SupabaseClient<Database>;
}

describe("upsertCachedMovie", () => {
  it("reuses existing TMDB movie, upserts new TMDB movie, and surfaces lookup/upsert errors", async () => {
    const existingClient = makeClient({
      maybeSingle: vi
        .fn()
        .mockResolvedValue({ data: { id: "m-existing" }, error: null }),
    });

    await expect(
      upsertCachedMovie(
        {
          tmdbId: 550,
          mediaType: "movie",
          title: "Fight Club",
          originalTitle: "Fight Club",
          year: 1999,
          genres: ["Drama"],
          runtimeMin: 139,
          overview: "Plot",
          posterPath: "/p.jpg",
          imdbId: "tt0137523",
          tmdbRating: 8.4,
        },
        existingClient,
      ),
    ).resolves.toBe("m-existing");

    const selectErrClient = makeClient({
      maybeSingle: vi
        .fn()
        .mockResolvedValue({ data: null, error: { message: "select failed" } }),
    });
    await expect(
      upsertCachedMovie(
        {
          tmdbId: 550,
          title: "Fight Club",
          originalTitle: null,
          year: null,
          genres: [],
          runtimeMin: null,
          overview: null,
          posterPath: null,
        },
        selectErrClient,
      ),
    ).rejects.toThrow(/select failed/);

    const upsertOkClient = makeClient({
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      upsertSingle: vi
        .fn()
        .mockResolvedValue({ data: { id: "m-new" }, error: null }),
    });
    await expect(
      upsertCachedMovie(
        {
          tmdbId: 551,
          mediaType: "tv",
          title: "  Andor  ",
          originalTitle: "   ",
          year: 2022,
          genres: [],
          runtimeMin: 45,
          overview: "  Rebellion ",
          posterPath: " /andor.jpg ",
          imdbId: "tt9253284",
          tmdbRating: 8.5,
        },
        upsertOkClient,
      ),
    ).resolves.toBe("m-new");

    const upsertErrClient = makeClient({
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      upsertSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    });
    await expect(
      upsertCachedMovie(
        {
          tmdbId: 552,
          title: "Fail",
          originalTitle: null,
          year: null,
          genres: [],
          runtimeMin: null,
          overview: null,
          posterPath: null,
        },
        upsertErrClient,
      ),
    ).rejects.toThrow(/Missing inserted id/);
  });

  it("inserts manual movies and surfaces insert errors", async () => {
    const insertOkClient = makeClient({
      insertSingle: vi
        .fn()
        .mockResolvedValue({ data: { id: "manual-id" }, error: null }),
    });
    await expect(
      upsertCachedMovie(
        {
          title: "Local Film",
          mediaType: "movie",
          year: 2026,
          genres: ["Indie"],
          overview: "  Great ",
          posterStoragePath: "user/posters/local.jpg",
        },
        insertOkClient,
      ),
    ).resolves.toBe("manual-id");

    const insertErrClient = makeClient({
      insertSingle: vi.fn().mockResolvedValue({
        data: null,
        error: { message: "insert denied" },
      }),
    });
    await expect(
      upsertCachedMovie({ title: "Local Film" }, insertErrClient),
    ).rejects.toThrow(/insert denied/);
  });
});
