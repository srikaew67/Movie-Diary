// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();
const mockRevalidatePath = vi.fn();
const mockGetTmdbMovieDetails = vi.fn();
const mockAddToWatchlist = vi.fn();
const mockRemoveFromWatchlist = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("@/lib/tmdb", () => ({
  getTmdbMovieDetails: (...args: unknown[]) => mockGetTmdbMovieDetails(...args),
}));

vi.mock("@/lib/watchlist", () => ({
  addToWatchlist: (...args: unknown[]) => mockAddToWatchlist(...args),
  removeFromWatchlist: (...args: unknown[]) => mockRemoveFromWatchlist(...args),
}));

import {
  addToWatchlistAction,
  removeFromWatchlistAction,
} from "@/app/(app)/watchlist/actions";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const WATCHLIST_ID = "77777777-7777-4777-8777-777777777777";

function mockAuth(authenticated: boolean) {
  mockCreateClient.mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: authenticated ? { id: USER_ID } : null },
        error: null,
      }),
    },
  });
}

describe("watchlist server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.TMDB_API_KEY;
  });

  it("handles auth, validation, TMDB enrichment/fallback, manual add, duplicates, and errors", async () => {
    mockAuth(false);
    expect((await addToWatchlistAction({})).error).toMatch(/signed in/i);

    mockAuth(true);
    expect(
      (await addToWatchlistAction({ note: "x".repeat(1001) })).error,
    ).toMatch(/1,000/);

    expect((await addToWatchlistAction({})).error).toMatch(/select a movie/i);

    expect(
      (
        await addToWatchlistAction({
          tmdbMovie: {
            tmdbId: -5,
            title: "",
            originalTitle: null,
            year: null,
            genres: [],
            runtimeMin: null,
            overview: null,
            posterPath: null,
          },
        })
      ).error,
    ).toBeTruthy();

    expect(
      (await addToWatchlistAction({ manualMovie: { title: "   " } })).error,
    ).toBeTruthy();

    process.env.TMDB_API_KEY = "test-key";
    mockGetTmdbMovieDetails.mockRejectedValueOnce(new Error("TMDB down"));
    mockAddToWatchlist.mockResolvedValueOnce({
      id: WATCHLIST_ID,
      alreadyExists: true,
    });

    const dup = await addToWatchlistAction({
      tmdbMovie: {
        tmdbId: 550,
        title: "Fight Club",
        originalTitle: null,
        year: 1999,
        genres: ["Drama"],
        runtimeMin: null,
        overview: null,
        posterPath: null,
      },
      note: "Weekend",
    });
    expect(dup).toEqual({
      error: "This movie is already on your watchlist.",
      watchlistId: WATCHLIST_ID,
      alreadyExists: true,
    });
    expect(mockRevalidatePath).not.toHaveBeenCalled();

    mockAddToWatchlist.mockResolvedValueOnce({
      id: WATCHLIST_ID,
      alreadyExists: false,
    });
    const okManual = await addToWatchlistAction({
      manualMovie: { title: "Manual Watchlist Film" },
    });
    expect(okManual).toEqual({
      error: null,
      watchlistId: WATCHLIST_ID,
      alreadyExists: false,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/watchlist");

    mockAddToWatchlist.mockRejectedValueOnce(new Error("Insert failed"));
    expect(
      (
        await addToWatchlistAction({
          manualMovie: { title: "Manual Watchlist Film" },
        })
      ).error,
    ).toBe("Insert failed");

    mockAddToWatchlist.mockRejectedValueOnce("non-error");
    expect(
      (
        await addToWatchlistAction({
          manualMovie: { title: "Manual Watchlist Film" },
        })
      ).error,
    ).toBe("Failed to add movie to watchlist.");
  });

  it("handles removeFromWatchlistAction auth, validation, success, and error paths", async () => {
    mockAuth(false);
    expect((await removeFromWatchlistAction(WATCHLIST_ID)).error).toMatch(
      /signed in/i,
    );

    mockAuth(true);
    expect((await removeFromWatchlistAction("not-a-uuid")).error).toMatch(
      /invalid/i,
    );

    mockRemoveFromWatchlist.mockResolvedValueOnce(undefined);
    expect(await removeFromWatchlistAction(WATCHLIST_ID)).toEqual({
      error: null,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/watchlist");

    mockRemoveFromWatchlist.mockRejectedValueOnce(new Error("Delete failed"));
    expect((await removeFromWatchlistAction(WATCHLIST_ID)).error).toBe(
      "Delete failed",
    );

    mockRemoveFromWatchlist.mockRejectedValueOnce("non-error");
    expect((await removeFromWatchlistAction(WATCHLIST_ID)).error).toBe(
      "Failed to remove item from watchlist.",
    );
  });
});
