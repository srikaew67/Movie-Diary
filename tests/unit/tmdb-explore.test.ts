// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreateClient, mockIsUserAllowlisted, mockGetServerLocale } =
  vi.hoisted(() => ({
    mockCreateClient: vi.fn(),
    mockIsUserAllowlisted: vi.fn(),
    mockGetServerLocale: vi.fn(),
  }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("@/lib/supabase/allowlist", () => ({
  isUserAllowlisted: (...args: unknown[]) => mockIsUserAllowlisted(...args),
}));

vi.mock("@/lib/i18n-server", () => ({
  getServerLocale: () => mockGetServerLocale(),
}));

import { GET as exploreRouteGet } from "@/app/api/tmdb/explore/route";
import { exploreTmdbMovies, TmdbUnavailableError } from "@/lib/tmdb";

describe("exploreTmdbMovies", () => {
  const originalApiKey = process.env.TMDB_API_KEY;
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.TMDB_API_KEY = "test-tmdb-key";
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalApiKey === undefined) {
      delete process.env.TMDB_API_KEY;
    } else {
      process.env.TMDB_API_KEY = originalApiKey;
    }
  });

  it("fetches weekly trending movies by default with 30-min revalidation", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          page: 1,
          total_pages: 10,
          results: [
            {
              id: 550,
              title: "Fight Club",
              original_title: "Fight Club",
              release_date: "1999-10-15",
              genre_ids: [18],
              overview: "An insomniac office worker...",
              poster_path: "/poster.jpg",
              vote_average: 8.43,
              vote_count: 25000,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const data = await exploreTmdbMovies({ category: "trending", locale: "en" });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0]!;
    expect(String(url)).toContain("/trending/movie/week");
    expect(String(url)).toContain("language=en-US");
    expect(init).toMatchObject({ next: { revalidate: 1800 } });
    expect(data).toEqual({
      page: 1,
      totalPages: 10,
      results: [
        {
          tmdbId: 550,
          title: "Fight Club",
          originalTitle: "Fight Club",
          year: 1999,
          genres: ["Drama"],
          runtimeMin: null,
          overview: "An insomniac office worker...",
          posterPath: "/poster.jpg",
          tmdbRating: 8.4,
        },
      ],
    });
  });

  it("uses /discover/movie with genre and vote_count.gte when filtering by genre or rating sort", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ page: 2, total_pages: 5, results: [] }),
        { status: 200 },
      ),
    );

    await exploreTmdbMovies({
      category: "trending",
      genreId: 10749,
      sort: "vote_average.desc",
      page: 2,
      locale: "th",
    });

    const [url] = mockFetch.mock.calls[0]!;
    const parsed = new URL(String(url));
    expect(parsed.pathname).toContain("/discover/movie");
    expect(parsed.searchParams.get("with_genres")).toBe("10749");
    expect(parsed.searchParams.get("sort_by")).toBe("vote_average.desc");
    expect(parsed.searchParams.get("vote_count.gte")).toBe("200");
    expect(parsed.searchParams.get("language")).toBe("th-TH");
    expect(parsed.searchParams.get("page")).toBe("2");
  });

  it("backfills missing Thai overviews from en-US results when locale is th", async () => {
    mockFetch
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            page: 1,
            total_pages: 1,
            results: [
              {
                id: 101,
                title: "หนังไทยขาดเรื่องย่อ",
                release_date: "2025-05-01",
                genre_ids: [18],
                overview: "",
                poster_path: "/a.jpg",
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            page: 1,
            total_pages: 1,
            results: [
              {
                id: 101,
                title: "English Title",
                release_date: "2025-05-01",
                genre_ids: [18],
                overview: "English fallback overview",
                poster_path: "/a.jpg",
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const data = await exploreTmdbMovies({
      category: "now_playing",
      locale: "th",
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(data.results[0]?.overview).toBe("English fallback overview");
    expect(data.results[0]?.genres).toEqual(["ดราม่า"]);
  });

  it("throws TmdbUnavailableError when TMDB returns an error status", async () => {
    mockFetch.mockResolvedValueOnce(new Response("rate limit", { status: 429 }));

    await expect(
      exploreTmdbMovies({ category: "top_rated" }),
    ).rejects.toBeInstanceOf(TmdbUnavailableError);
  });
});

describe("GET /api/tmdb/explore", () => {
  const originalApiKey = process.env.TMDB_API_KEY;
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.TMDB_API_KEY = "test-tmdb-key";
    vi.stubGlobal("fetch", mockFetch);
    mockGetServerLocale.mockResolvedValue("en");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalApiKey === undefined) {
      delete process.env.TMDB_API_KEY;
    } else {
      process.env.TMDB_API_KEY = originalApiKey;
    }
  });

  it("returns 401 for unauthenticated requests and 403 for non-allowlisted users", async () => {
    mockCreateClient.mockResolvedValueOnce({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) },
    });

    const unauth = await exploreRouteGet(
      new Request("http://localhost:3000/api/tmdb/explore"),
    );
    expect(unauth.status).toBe(401);

    mockCreateClient.mockResolvedValueOnce({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "u-1" } },
          error: null,
        }),
      },
    });
    mockIsUserAllowlisted.mockResolvedValueOnce(false);

    const forbidden = await exploreRouteGet(
      new Request("http://localhost:3000/api/tmdb/explore"),
    );
    expect(forbidden.status).toBe(403);
  });

  it("returns 200 explore results for valid authenticated allowlisted user", async () => {
    mockCreateClient.mockResolvedValueOnce({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "u-1" } },
          error: null,
        }),
      },
    });
    mockIsUserAllowlisted.mockResolvedValueOnce(true);

    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          page: 1,
          total_pages: 3,
          results: [
            {
              id: 777,
              title: "Past Lives",
              release_date: "2023-06-02",
              genre_ids: [18, 10749],
              overview: "Nora and Hae Sung...",
              poster_path: "/past.jpg",
              vote_average: 7.9,
              vote_count: 1500,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const response = await exploreRouteGet(
      new Request(
        "http://localhost:3000/api/tmdb/explore?category=top_rated&page=1",
      ),
    );
    expect(response.status).toBe(200);
    const json = (await response.json()) as {
      page: number;
      totalPages: number;
      results: Array<{ tmdbId: number; title: string }>;
    };
    expect(json.page).toBe(1);
    expect(json.totalPages).toBe(3);
    expect(json.results[0]).toMatchObject({ tmdbId: 777, title: "Past Lives" });
  });
});
