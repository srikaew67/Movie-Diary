// @vitest-environment node

import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/types/database";

const { authorize, explore } = vi.hoisted(() => ({
  authorize: vi.fn(),
  explore: vi.fn(),
}));

vi.mock("@/lib/supabase/api-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/supabase/api-auth")>()),
  requireAllowlistedApiUser: authorize,
}));
vi.mock("@/lib/tmdb", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/tmdb")>()),
  exploreTmdbMovies: explore,
}));

import { GET } from "@/app/api/tmdb/explore/route";
import { GET as search } from "@/app/api/tmdb/search/route";

describe("GET /api/tmdb/explore", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    ["explore?type=invalid", GET],
    ["search", search],
  ])(
    "prevents caching invalid %s responses after authentication",
    async (path, handler) => {
      authorize.mockResolvedValue({ supabase: {} });

      const response = await handler(
        new Request(`https://diary.test/api/tmdb/${path}`),
      );

      expect(response.status).toBe(400);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    },
  );

  it.each([401, 403])(
    "returns %s before fetching TMDB when access is denied",
    async (status) => {
      authorize.mockResolvedValue(NextResponse.json({}, { status }));

      const response = await GET(
        new Request("https://diary.test/api/tmdb/explore"),
      );

      expect(response.status).toBe(status);
      expect(explore).not.toHaveBeenCalled();
    },
  );

  it("queries diary status only for the current results and distinguishes movie and TV IDs", async () => {
    const urls: URL[] = [];
    const supabase = createClient<Database>(
      "https://diary-data.test",
      "test-key",
      {
        auth: { persistSession: false },
        global: {
          fetch: async (input) => {
            urls.push(new URL(String(input)));
            return Response.json([
              {
                tmdb_id: 10,
                media_type: "tv",
                entries: [{ id: "entry" }],
                watchlist: [],
              },
              {
                tmdb_id: 10,
                media_type: "movie",
                entries: [],
                watchlist: [{ id: "watchlist" }],
              },
            ]);
          },
        },
      },
    );
    authorize.mockResolvedValue({ supabase });
    explore.mockResolvedValue({
      page: 2,
      totalPages: 5,
      results: [
        { tmdbId: 10, mediaType: "movie" },
        { tmdbId: 10, mediaType: "tv" },
        { tmdbId: 20, mediaType: "movie" },
      ],
    });

    const response = await GET(
      new Request("https://diary.test/api/tmdb/explore?type=all&page=2"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({
      page: 2,
      totalPages: 5,
      results: [
        {
          tmdbId: 10,
          mediaType: "movie",
          isWatched: false,
          isInWatchlist: true,
        },
        { tmdbId: 10, mediaType: "tv", isWatched: true, isInWatchlist: false },
        {
          tmdbId: 20,
          mediaType: "movie",
          isWatched: false,
          isInWatchlist: false,
        },
      ],
    });
    expect(urls.map((url) => url.pathname)).toEqual(["/rest/v1/movies"]);
    expect(urls[0].searchParams.get("or")).toBe(
      "(and(media_type.eq.movie,tmdb_id.in.(10,20)),and(media_type.eq.tv,tmdb_id.in.(10)))",
    );
    expect(urls[0].searchParams.get("entries.limit")).toBe("1");
    expect(urls[0].searchParams.get("watchlist.limit")).toBe("1");
    expect(urls[0].searchParams.get("watchlist.watched_entry_id")).toBe(
      "is.null",
    );
  });
});
