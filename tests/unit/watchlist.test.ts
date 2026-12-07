// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();
const mockUpsertCachedMovie = vi.fn();
const mockGetTmdbMovieDetails = vi.fn();
const mockRevalidatePath = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("@/lib/movies", () => ({
  upsertCachedMovie: (...args: unknown[]) => mockUpsertCachedMovie(...args),
}));

vi.mock("@/lib/tmdb", () => ({
  getTmdbMovieDetails: (...args: unknown[]) => mockGetTmdbMovieDetails(...args),
}));

vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => mockRevalidatePath(path),
}));

import {
  addToWatchlistAction,
  removeFromWatchlistAction,
} from "@/app/(app)/watchlist/actions";
import {
  addToWatchlist,
  getActiveWatchlist,
  removeFromWatchlist,
} from "@/lib/watchlist";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const MOVIE_ID = "44444444-4444-4444-8444-444444444444";
const WATCHLIST_ID = "77777777-7777-4777-8777-777777777777";

describe("watchlist lib and actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.TMDB_API_KEY;
  });

  it("getActiveWatchlist fetches unwatched items ordered newest first with movie and addedByProfile", async () => {
    const order = vi.fn().mockResolvedValue({
      data: [
        {
          id: WATCHLIST_ID,
          movie_id: MOVIE_ID,
          added_by: USER_ID,
          note: "Must watch on a rainy Sunday",
          watched_entry_id: null,
          created_at: "2026-12-04T19:00:00.000Z",
          movie: {
            id: MOVIE_ID,
            tmdb_id: 129,
            title: "Spirited Away",
            original_title: "千と千尋の神隠し",
            year: 2001,
            runtime_min: 125,
            genres: ["Animation", "Family", "Fantasy"],
            overview: "Chihiro enters a world ruled by gods and spirits.",
            poster_path: "/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg",
            poster_storage_path: null,
            created_at: "2026-12-04T19:00:00.000Z",
          },
          profile: [
            {
              id: USER_ID,
              display_name: "Partner",
              avatar_url: null,
              accent_color: "#4A7C7C",
            },
          ],
        },
      ],
      error: null,
    });
    const isNull = vi.fn(() => ({ order }));
    const select = vi.fn(() => ({ is: isNull }));
    const from = vi.fn(() => ({ select }));

    const mockSupabase = { from } as never;
    const items = await getActiveWatchlist(mockSupabase);

    expect(from).toHaveBeenCalledWith("watchlist");
    expect(isNull).toHaveBeenCalledWith("watched_entry_id", null);
    expect(order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(items).toHaveLength(1);
    expect(items[0]?.movie.title).toBe("Spirited Away");
    expect(items[0]?.addedByProfile).toEqual({
      id: USER_ID,
      display_name: "Partner",
      avatar_url: null,
      accent_color: "#4A7C7C",
    });
  });

  it("getActiveWatchlist falls back to getRequestSupabaseClient and bypasses unstable_cache in test runtime when signing avatars", async () => {
    const createSignedUrls = vi.fn().mockResolvedValue({
      data: [
        {
          path: "user-1/avatars/partner.jpg",
          signedUrl: "https://supabase.test/sign/partner.jpg",
          error: null,
        },
      ],
      error: null,
    });
    const order = vi.fn().mockResolvedValue({
      data: [
        {
          id: WATCHLIST_ID,
          movie_id: MOVIE_ID,
          added_by: USER_ID,
          note: null,
          watched_entry_id: null,
          created_at: "2026-12-04T19:00:00.000Z",
          movie: {
            id: MOVIE_ID,
            tmdb_id: 129,
            title: "Spirited Away",
            original_title: "千と千尋の神隠し",
            year: 2001,
            runtime_min: 125,
            genres: ["Animation"],
            overview: null,
            poster_path: "/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg",
            poster_storage_path: null,
            created_at: "2026-12-04T19:00:00.000Z",
          },
          profile: {
            id: USER_ID,
            display_name: "Partner",
            avatar_url: "user-1/avatars/partner.jpg",
            accent_color: "#4A7C7C",
          },
        },
      ],
      error: null,
    });
    const isNull = vi.fn(() => ({ order }));
    const select = vi.fn(() => ({ is: isNull }));
    const from = vi.fn(() => ({ select }));

    mockCreateClient.mockResolvedValue({
      from,
      storage: {
        from: vi.fn(() => ({ createSignedUrls })),
      },
    });

    const items = await getActiveWatchlist();

    expect(mockCreateClient).toHaveBeenCalledTimes(1);
    expect(createSignedUrls).toHaveBeenCalledWith(
      ["user-1/avatars/partner.jpg"],
      3600,
    );
    expect(items[0]?.addedByProfile?.avatarSignedUrl).toBe(
      "https://supabase.test/sign/partner.jpg",
    );
  });

  it("addToWatchlist prevents duplicate active items for the same movie", async () => {
    mockUpsertCachedMovie.mockResolvedValue(MOVIE_ID);

    const maybeSingle = vi.fn().mockResolvedValue({
      data: { id: WATCHLIST_ID },
      error: null,
    });
    const isNull = vi.fn(() => ({ maybeSingle }));
    const eq = vi.fn(() => ({ is: isNull }));
    const select = vi.fn(() => ({ eq }));
    const insert = vi.fn();
    const from = vi.fn(() => ({ select, insert }));

    const result = await addToWatchlist(
      {
        movie: {
          tmdbId: 129,
          title: "Spirited Away",
          originalTitle: "千と千尋の神隠し",
          year: 2001,
          genres: ["Animation"],
          runtimeMin: 125,
          overview: null,
          posterPath: "/poster.jpg",
        },
        addedBy: USER_ID,
        note: "Rewatch queue",
      },
      { from } as never,
    );

    expect(result).toEqual({
      id: WATCHLIST_ID,
      movieId: MOVIE_ID,
      alreadyExists: true,
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it("removeFromWatchlist deletes by watchlist ID", async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const del = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ delete: del }));

    await removeFromWatchlist(WATCHLIST_ID, { from } as never);

    expect(from).toHaveBeenCalledWith("watchlist");
    expect(eq).toHaveBeenCalledWith("id", WATCHLIST_ID);
  });

  it("addToWatchlistAction rejects unauthenticated users", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      },
    });

    const result = await addToWatchlistAction({
      manualMovie: { title: "Past Lives" },
    });

    expect(result.error).toMatch(/signed in/i);
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("addToWatchlistAction validates input, caches TMDB movie, inserts watchlist item, and revalidates", async () => {
    mockUpsertCachedMovie.mockResolvedValue(MOVIE_ID);

    const existingMaybeSingle = vi.fn().mockResolvedValue({
      data: null,
      error: null,
    });
    const existingIs = vi.fn(() => ({ maybeSingle: existingMaybeSingle }));
    const existingEq = vi.fn(() => ({ is: existingIs }));
    const existingSelect = vi.fn(() => ({ eq: existingEq }));

    const insertSingle = vi.fn().mockResolvedValue({
      data: { id: WATCHLIST_ID },
      error: null,
    });
    const insertSelect = vi.fn(() => ({ single: insertSingle }));
    const insert = vi.fn(() => ({ select: insertSelect }));

    const from = vi.fn((table: string) => {
      if (table === "watchlist") {
        return { select: existingSelect, insert };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from,
    });

    const result = await addToWatchlistAction({
      tmdbMovie: {
        tmdbId: 666277,
        title: "Past Lives",
        originalTitle: "Past Lives",
        year: 2023,
        genres: ["Drama", "Romance"],
        runtimeMin: 106,
        overview: "Nora and Hae Sung reunite.",
        posterPath: "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
      },
      note: "  Watch with popcorn  ",
    });

    expect(result).toEqual({
      error: null,
      watchlistId: WATCHLIST_ID,
      alreadyExists: false,
    });
    expect(mockUpsertCachedMovie).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledWith({
      movie_id: MOVIE_ID,
      added_by: USER_ID,
      note: "Watch with popcorn",
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/watchlist");
  });

  it("addToWatchlistAction returns friendly error when movie is already active on watchlist", async () => {
    mockUpsertCachedMovie.mockResolvedValue(MOVIE_ID);

    const existingMaybeSingle = vi.fn().mockResolvedValue({
      data: { id: WATCHLIST_ID },
      error: null,
    });
    const existingIs = vi.fn(() => ({ maybeSingle: existingMaybeSingle }));
    const existingEq = vi.fn(() => ({ is: existingIs }));
    const existingSelect = vi.fn(() => ({ eq: existingEq }));
    const insert = vi.fn();

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from: vi.fn(() => ({ select: existingSelect, insert })),
    });

    const result = await addToWatchlistAction({
      manualMovie: { title: "Past Lives", year: 2023 },
    });

    expect(result.error).toMatch(/already on your watchlist/i);
    expect(result.alreadyExists).toBe(true);
    expect(insert).not.toHaveBeenCalled();
  });

  it("removeFromWatchlistAction validates UUID, deletes item, and revalidates /watchlist", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from: vi.fn(),
    });

    const invalidResult = await removeFromWatchlistAction("not-a-uuid");
    expect(invalidResult.error).toMatch(/invalid/i);

    const eq = vi.fn().mockResolvedValue({ error: null });
    const del = vi.fn(() => ({ eq }));
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: USER_ID } },
          error: null,
        }),
      },
      from: vi.fn(() => ({ delete: del })),
    });

    const validResult = await removeFromWatchlistAction(WATCHLIST_ID);
    expect(validResult).toEqual({ error: null });
    expect(eq).toHaveBeenCalledWith("id", WATCHLIST_ID);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/watchlist");
  });
});
