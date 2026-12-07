// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

import {
  TmdbUnavailableError,
  buildImdbUrl,
  containsThaiText,
  getTmdbMovieDetails,
  localizeTmdbGenres,
  needsLocalizedMovieFetch,
  searchTmdbMovies,
} from "@/lib/tmdb";
import { upsertCachedMovie } from "@/lib/movies";
import { GET } from "@/app/api/tmdb/search/route";
import type { Database } from "@/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("TMDB search, caching, and API route", () => {
  const originalTmdbApiKey = process.env.TMDB_API_KEY;
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.TMDB_API_KEY = "test-tmdb-api-key";
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalTmdbApiKey === undefined) {
      delete process.env.TMDB_API_KEY;
    } else {
      process.env.TMDB_API_KEY = originalTmdbApiKey;
    }
  });

  describe("searchTmdbMovies", () => {
    it("normalizes TMDB search results including genres, year, and posterPath", async () => {
      mockFetch.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 27205,
                title: "Inception",
                original_title: "Inception",
                release_date: "2010-07-16",
                genre_ids: [28, 878, 12, 999999],
                overview: "A thief who steals corporate secrets...",
                poster_path: "/9gk7adHYeDvHkCSEqAvQNLV5Uge.jpg",
              },
              {
                id: 12345,
                title: "Untitled Indie",
                original_title: "",
                release_date: "",
                genre_ids: [18],
                overview: "   ",
                poster_path: "indie.jpg",
              },
              {
                id: 67890,
                title: "No Poster Film",
                original_title: "Film Sans Affiche",
                release_date: "invalid-date",
                genre_ids: [],
                overview: null,
                poster_path: "",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

      const results = await searchTmdbMovies("  Inception  ");

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [calledUrl] = mockFetch.mock.calls[0] as [string];
      expect(calledUrl).toContain("https://api.themoviedb.org/3/search/movie");
      expect(calledUrl).toContain("query=Inception");
      expect(calledUrl).toContain("api_key=test-tmdb-api-key");

      expect(results).toEqual([
        {
          tmdbId: 27205,
          title: "Inception",
          originalTitle: "Inception",
          year: 2010,
          genres: ["Action", "Science Fiction", "Adventure"],
          runtimeMin: null,
          overview: "A thief who steals corporate secrets...",
          posterPath: "/9gk7adHYeDvHkCSEqAvQNLV5Uge.jpg",
        },
        {
          tmdbId: 12345,
          title: "Untitled Indie",
          originalTitle: null,
          year: null,
          genres: ["Drama"],
          runtimeMin: null,
          overview: null,
          posterPath: "/indie.jpg",
        },
        {
          tmdbId: 67890,
          title: "No Poster Film",
          originalTitle: "Film Sans Affiche",
          year: null,
          genres: [],
          runtimeMin: null,
          overview: null,
          posterPath: null,
        },
      ]);
    });

    it("returns an empty array for blank queries without calling fetch", async () => {
      const results = await searchTmdbMovies("   ");
      expect(results).toEqual([]);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("throws TmdbUnavailableError when TMDB_API_KEY is missing", async () => {
      delete process.env.TMDB_API_KEY;

      await expect(searchTmdbMovies("Inception")).rejects.toBeInstanceOf(
        TmdbUnavailableError,
      );
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("throws TmdbUnavailableError on 429 rate-limit response", async () => {
      mockFetch.mockResolvedValueOnce(
        new Response(JSON.stringify({ status_message: "Rate limit exceeded" }), {
          status: 429,
        }),
      );

      await expect(searchTmdbMovies("Inception")).rejects.toBeInstanceOf(
        TmdbUnavailableError,
      );
    });

    it("throws TmdbUnavailableError on 500 response", async () => {
      mockFetch.mockResolvedValueOnce(
        new Response("Internal Server Error", { status: 500 }),
      );

      await expect(searchTmdbMovies("Inception")).rejects.toBeInstanceOf(
        TmdbUnavailableError,
      );
    });

    it("throws TmdbUnavailableError on network error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("ECONNREFUSED"));

      await expect(searchTmdbMovies("Inception")).rejects.toBeInstanceOf(
        TmdbUnavailableError,
      );
    });

    it("fetches and normalizes movie details including runtimeMin", async () => {
      mockFetch.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 27205,
            title: "Inception",
            original_title: "Inception",
            release_date: "2010-07-16",
            runtime: 148,
            genres: [
              { id: 28, name: "Action" },
              { id: 878, name: "Science Fiction" },
            ],
            overview: "Dreams within dreams.",
            poster_path: "/poster.jpg",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

      const detail = await getTmdbMovieDetails(27205);

      const [, calledInit] = mockFetch.mock.calls[0] as [
        string,
        RequestInit & { next?: { revalidate: number } },
      ];
      expect(calledInit).toEqual(
        expect.objectContaining({
          next: { revalidate: 86400 },
        }),
      );

      expect(detail).toEqual({
        tmdbId: 27205,
        title: "Inception",
        originalTitle: "Inception",
        year: 2010,
        genres: ["Action", "Science Fiction"],
        runtimeMin: 148,
        overview: "Dreams within dreams.",
        posterPath: "/poster.jpg",
      });
    });
  });

  describe("upsertCachedMovie", () => {
    it("reuses existing movie_id when tmdb_id and media_type already exist", async () => {
      const maybeSingle = vi.fn().mockResolvedValue({
        data: { id: "movie-existing-uuid" },
        error: null,
      });
      const eqMediaType = vi.fn(() => ({ maybeSingle }));
      const eqTmdbId = vi.fn(() => ({ eq: eqMediaType }));
      const select = vi.fn(() => ({ eq: eqTmdbId }));
      const upsert = vi.fn();
      const insert = vi.fn();
      const from = vi.fn(() => ({ select, upsert, insert }));

      const client = { from } as unknown as SupabaseClient<Database>;

      const movieId = await upsertCachedMovie(
        {
          tmdbId: 27205,
          title: "Inception",
          originalTitle: "Inception",
          year: 2010,
          genres: ["Action", "Science Fiction"],
          runtimeMin: 148,
          overview: "A thief...",
          posterPath: "/poster.jpg",
        },
        client,
      );

      expect(movieId).toBe("movie-existing-uuid");
      expect(from).toHaveBeenCalledWith("movies");
      expect(eqTmdbId).toHaveBeenCalledWith("tmdb_id", 27205);
      expect(eqMediaType).toHaveBeenCalledWith("media_type", "movie");
      expect(upsert).not.toHaveBeenCalled();
      expect(insert).not.toHaveBeenCalled();
    });

    it("inserts/upserts a new TMDB movie when tmdb_id is not cached yet", async () => {
      const maybeSingle = vi
        .fn()
        .mockResolvedValue({ data: null, error: null });
      const eqMediaType = vi.fn(() => ({ maybeSingle }));
      const eqTmdbId = vi.fn(() => ({ eq: eqMediaType }));

      const single = vi.fn().mockResolvedValue({
        data: { id: "movie-new-uuid" },
        error: null,
      });
      const upsertSelect = vi.fn(() => ({ single }));
      const upsert = vi.fn(() => ({ select: upsertSelect }));

      const select = vi.fn(() => ({ eq: eqTmdbId }));
      const from = vi.fn(() => ({ select, upsert }));

      const client = { from } as unknown as SupabaseClient<Database>;

      const movieId = await upsertCachedMovie(
        {
          tmdbId: 157336,
          title: "Interstellar",
          originalTitle: "Interstellar",
          year: 2014,
          genres: ["Adventure", "Drama", "Science Fiction"],
          runtimeMin: null,
          overview: "Space exploration.",
          posterPath: "/interstellar.jpg",
        },
        client,
      );

      expect(movieId).toBe("movie-new-uuid");
      expect(upsert).toHaveBeenCalledWith(
        {
          tmdb_id: 157336,
          media_type: "movie",
          title: "Interstellar",
          original_title: "Interstellar",
          year: 2014,
          runtime_min: null,
          genres: ["Adventure", "Drama", "Science Fiction"],
          overview: "Space exploration.",
          poster_path: "/interstellar.jpg",
        },
        { onConflict: "media_type,tmdb_id" },
      );
    });

    it("caches TV series with media_type = 'tv' without colliding with movie tmdb_id", async () => {
      const maybeSingle = vi
        .fn()
        .mockResolvedValue({ data: null, error: null });
      const eqMediaType = vi.fn(() => ({ maybeSingle }));
      const eqTmdbId = vi.fn(() => ({ eq: eqMediaType }));

      const single = vi.fn().mockResolvedValue({
        data: { id: "tv-new-uuid" },
        error: null,
      });
      const upsertSelect = vi.fn(() => ({ single }));
      const upsert = vi.fn(() => ({ select: upsertSelect }));

      const select = vi.fn(() => ({ eq: eqTmdbId }));
      const from = vi.fn(() => ({ select, upsert }));

      const client = { from } as unknown as SupabaseClient<Database>;

      const seriesId = await upsertCachedMovie(
        {
          tmdbId: 157336,
          mediaType: "tv",
          title: "Dark",
          originalTitle: "Dark",
          year: 2017,
          genres: ["Drama", "Mystery"],
          runtimeMin: 55,
          overview: "Time travel mystery.",
          posterPath: "/dark.jpg",
        },
        client,
      );

      expect(seriesId).toBe("tv-new-uuid");
      expect(eqMediaType).toHaveBeenCalledWith("media_type", "tv");
      expect(upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          tmdb_id: 157336,
          media_type: "tv",
          title: "Dark",
        }),
        { onConflict: "media_type,tmdb_id" },
      );
    });

    it("inserts a manual movie with tmdb_id null using default server client when omitted", async () => {
      const single = vi.fn().mockResolvedValue({
        data: { id: "manual-movie-uuid" },
        error: null,
      });
      const insertSelect = vi.fn(() => ({ single }));
      const insert = vi.fn(() => ({ select: insertSelect }));
      const from = vi.fn(() => ({ insert }));

      mockCreateClient.mockResolvedValue({ from });

      const movieId = await upsertCachedMovie({
        title: "Our Home Video",
        year: 2025,
        runtimeMin: 95,
        genres: ["Documentary"],
        overview: "A personal film.",
        posterStoragePath: "posters/home-video.jpg",
      });

      expect(movieId).toBe("manual-movie-uuid");
      expect(mockCreateClient).toHaveBeenCalledTimes(1);
      expect(from).toHaveBeenCalledWith("movies");
      expect(insert).toHaveBeenCalledWith({
        tmdb_id: null,
        title: "Our Home Video",
        original_title: null,
        year: 2025,
        runtime_min: 95,
        genres: ["Documentary"],
        overview: "A personal film.",
        poster_path: null,
        poster_storage_path: "posters/home-video.jpg",
      });
    });
  });

  describe("GET /api/tmdb/search", () => {
    function createAuthSupabaseMock({
      allowlisted = true,
      allowlistError = null,
    }: {
      allowlisted?: boolean;
      allowlistError?: { message: string } | null;
    } = {}) {
      const maybeSingle = vi.fn().mockResolvedValue({
        data: allowlisted ? { email: "owner@moviediary.test" } : null,
        error: allowlistError,
      });
      const limit = vi.fn(() => ({ maybeSingle }));
      const select = vi.fn(() => ({ limit }));
      const from = vi.fn((table: string) => {
        if (table === "allowed_users") {
          return { select };
        }
        throw new Error(`Unexpected table: ${table}`);
      });

      return {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: "user-1" } },
            error: null,
          }),
        },
        from,
      };
    }

    it("returns 401 when request is unauthenticated", async () => {
      mockCreateClient.mockResolvedValue({
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: null,
          }),
        },
      });

      const response = await GET(
        new Request("http://localhost:3000/api/tmdb/search?q=Inception"),
      );

      expect(response.status).toBe(401);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("returns 403 when authenticated user is not allowlisted", async () => {
      mockCreateClient.mockResolvedValue(
        createAuthSupabaseMock({ allowlisted: false }),
      );

      const response = await GET(
        new Request("http://localhost:3000/api/tmdb/search?q=Inception"),
      );

      expect(response.status).toBe(403);
      await expect(response.json()).resolves.toEqual({
        error: "Access restricted to allowlisted users.",
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("returns 403 when allowlist lookup fails", async () => {
      mockCreateClient.mockResolvedValue(
        createAuthSupabaseMock({
          allowlisted: false,
          allowlistError: { message: "RLS failure" },
        }),
      );

      const response = await GET(
        new Request("http://localhost:3000/api/tmdb/search?q=Inception"),
      );

      expect(response.status).toBe(403);
      await expect(response.json()).resolves.toEqual({
        error: "Access restricted to allowlisted users.",
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("returns 400 when q query param is missing", async () => {
      mockCreateClient.mockResolvedValue(createAuthSupabaseMock());

      const response = await GET(
        new Request("http://localhost:3000/api/tmdb/search"),
      );

      expect(response.status).toBe(400);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("returns 200 with empty results when q is blank", async () => {
      mockCreateClient.mockResolvedValue(createAuthSupabaseMock());

      const response = await GET(
        new Request("http://localhost:3000/api/tmdb/search?q=%20%20"),
      );

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ results: [] });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("returns 200 with normalized TMDB results for authenticated users", async () => {
      mockCreateClient.mockResolvedValue(createAuthSupabaseMock());

      mockFetch.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 27205,
                title: "Inception",
                original_title: "Inception",
                release_date: "2010-07-16",
                genre_ids: [28, 878],
                overview: "Dream heist.",
                poster_path: "/inception.jpg",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

      const response = await GET(
        new Request("http://localhost:3000/api/tmdb/search?q=Inception"),
      );

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        results: [
          {
            tmdbId: 27205,
            title: "Inception",
            originalTitle: "Inception",
            year: 2010,
            genres: ["Action", "Science Fiction"],
            runtimeMin: null,
            overview: "Dream heist.",
            posterPath: "/inception.jpg",
          },
        ],
      });
    });

    it("returns 503 with fallbackToManual: true when TMDB is unavailable", async () => {
      mockCreateClient.mockResolvedValue(createAuthSupabaseMock());

      mockFetch.mockResolvedValueOnce(
        new Response("Too Many Requests", { status: 429 }),
      );

      const response = await GET(
        new Request("http://localhost:3000/api/tmdb/search?q=Inception"),
      );

      expect(response.status).toBe(503);
      const body = await response.json();
      expect(body).toMatchObject({
        fallbackToManual: true,
      });
      expect(typeof body.error).toBe("string");
      expect(body.error.length).toBeGreaterThan(0);
    });

    it("supports Thai TMDB search (language=th-TH) and falls back to English overview when Thai overview is missing", async () => {
      mockFetch
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              results: [
                {
                  id: 27205,
                  title: "อินเซ็ปชั่น จิตพิฆาตโลก",
                  original_title: "Inception",
                  release_date: "2010-07-16",
                  genre_ids: [28],
                  overview: "",
                  poster_path: "/inception.jpg",
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              results: [
                {
                  id: 27205,
                  title: "Inception",
                  original_title: "Inception",
                  release_date: "2010-07-16",
                  genre_ids: [28],
                  overview: "A thief enters dreams to plant an idea.",
                  poster_path: "/inception.jpg",
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );

      const results = await searchTmdbMovies("Inception", "th");

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect((mockFetch.mock.calls[0] as [string])[0]).toContain(
        "language=th-TH",
      );
      expect((mockFetch.mock.calls[1] as [string])[0]).toContain(
        "language=en-US",
      );
      expect(results[0]).toMatchObject({
        tmdbId: 27205,
        title: "อินเซ็ปชั่น จิตพิฆาตโลก",
        overview: "A thief enters dreams to plant an idea.",
      });
    });

    it("fetches Thai movie details and falls back to English overview when Thai overview is empty", async () => {
      mockFetch
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              id: 27205,
              title: "อินเซ็ปชั่น",
              original_title: "Inception",
              release_date: "2010-07-16",
              genres: [{ id: 28, name: "บู๊" }],
              runtime: 148,
              overview: null,
              poster_path: "/inception.jpg",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              id: 27205,
              title: "Inception",
              original_title: "Inception",
              release_date: "2010-07-16",
              genres: [{ id: 28, name: "Action" }],
              runtime: 148,
              overview: "A skilled extractor enters shared dreams.",
              poster_path: "/inception.jpg",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );

      const details = await getTmdbMovieDetails(27205, "th");

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect((mockFetch.mock.calls[0] as [string, RequestInit])[1]).toEqual(
        expect.objectContaining({ next: { revalidate: 86400 } }),
      );
      expect((mockFetch.mock.calls[1] as [string, RequestInit])[1]).toEqual(
        expect.objectContaining({ next: { revalidate: 86400 } }),
      );

      expect(details.title).toBe("อินเซ็ปชั่น");
      expect(details.overview).toBe("A skilled extractor enters shared dreams.");
      expect(details.runtimeMin).toBe(148);
    });

    it("extracts normalized imdbId, vote_average as tmdbRating, and builds IMDb URLs", async () => {
      mockFetch.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 27205,
            imdb_id: "TT1375666",
            vote_average: 8.367,
            vote_count: 35000,
            title: "Inception",
            original_title: "Inception",
            release_date: "2010-07-16",
            runtime: 148,
            genres: [{ id: 28, name: "Action" }],
            overview: "Shared dreams.",
            poster_path: "/inception.jpg",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

      const details = await getTmdbMovieDetails(27205);
      expect(details.imdbId).toBe("tt1375666");
      expect(details.tmdbRating).toBe(8.4);
      expect(buildImdbUrl(details.imdbId)).toBe(
        "https://www.imdb.com/title/tt1375666/",
      );
      expect(buildImdbUrl("invalid")).toBeNull();
    });

    it("fetches TV series details from /tv/{id} with external_ids and normalizes name, first_air_date, and episode_run_time", async () => {
      mockFetch.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 70523,
            name: "Dark",
            original_name: "Dark",
            first_air_date: "2017-12-01",
            episode_run_time: [53, 60],
            genres: [{ id: 18, name: "Drama" }, { id: 9648, name: "Mystery" }],
            overview: "A family saga with a supernatural twist.",
            poster_path: "/dark.jpg",
            vote_average: 8.41,
            vote_count: 6500,
            external_ids: {
              imdb_id: "tt5753856",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

      const details = await getTmdbMovieDetails(70523, "en", "tv");
      const [calledUrl] = mockFetch.mock.calls[0]!;
      expect(String(calledUrl)).toContain("/tv/70523");
      expect(String(calledUrl)).toContain("append_to_response=external_ids");
      expect(details).toEqual({
        tmdbId: 70523,
        mediaType: "tv",
        title: "Dark",
        originalTitle: "Dark",
        year: 2017,
        genres: ["Drama", "Mystery"],
        runtimeMin: 53,
        overview: "A family saga with a supernatural twist.",
        posterPath: "/dark.jpg",
        imdbId: "tt5753856",
        tmdbRating: 8.4,
      });
    });

    it("searches both movies and series via /search/multi when mediaType is all", async () => {
      mockFetch.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 10,
                media_type: "movie",
                title: "Dune",
                release_date: "2021-10-22",
                genre_ids: [878],
              },
              {
                id: 20,
                media_type: "tv",
                name: "Dark",
                first_air_date: "2017-12-01",
                genre_ids: [18, 10765],
              },
              {
                id: 30,
                media_type: "person",
                name: "Someone",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

      const results = await searchTmdbMovies("D", "en", "all");
      expect(String(mockFetch.mock.calls[0]![0])).toContain("/search/multi");
      expect(results).toHaveLength(2);
      expect(results[0]!.mediaType).toBeUndefined();
      expect(results[1]!.mediaType).toBe("tv");
    });

    it("detects Thai text and translates TMDB genres bidirectionally between th and en", () => {
      expect(containsThaiText("ดราม่า")).toBe(true);
      expect(containsThaiText("Drama")).toBe(false);
      expect(containsThaiText(null)).toBe(false);

      expect(
        localizeTmdbGenres(
          ["ดราม่า", "โรแมนติก", "นิยายวิทยาศาสตร์", "บู๊", "แอ็กชันและผจญภัย"],
          "en",
        ),
      ).toEqual([
        "Drama",
        "Romance",
        "Science Fiction",
        "Action",
        "Action & Adventure",
      ]);

      expect(
        localizeTmdbGenres(["Drama", "Comedy", "Science Fiction"], "th"),
      ).toEqual(["ดราม่า", "ตลก", "ไซไฟ"]);
    });

    it("flags cached movies with Thai text as needing localized TMDB fetch in en locale", () => {
      expect(
        needsLocalizedMovieFetch(
          {
            tmdb_id: 27205,
            title: "อินเซปชัน",
            overview: "เรื่องย่อภาษาไทย",
            genres: ["ไซไฟ", "แอ็กชัน"],
            imdb_id: "tt1375666",
            tmdb_rating: 8.4,
          },
          "en",
        ),
      ).toBe(true);

      expect(
        needsLocalizedMovieFetch(
          {
            tmdb_id: 27205,
            title: "Inception",
            overview: "A thief steals secrets through dream-sharing.",
            genres: ["Science Fiction", "Action"],
            imdb_id: "tt1375666",
            tmdb_rating: 8.4,
          },
          "en",
        ),
      ).toBe(false);

      expect(
        needsLocalizedMovieFetch(
          {
            tmdb_id: 27205,
            title: "Inception",
            overview: "A thief steals secrets through dream-sharing.",
            genres: ["Science Fiction", "Action"],
            imdb_id: "tt1375666",
            tmdb_rating: 8.4,
          },
          "th",
        ),
      ).toBe(true);
    });
  });
});
