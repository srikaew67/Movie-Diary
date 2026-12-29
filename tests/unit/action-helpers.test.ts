// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();
const mockUpsertCachedMovie = vi.fn();
const mockGetTmdbMovieDetails = vi.fn();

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
  revalidatePath: vi.fn(),
}));

import {
  normalizeEntryPhotos,
  normalizeOptionalText,
  resolveMovieIdForEntry,
  type ServerSupabaseClient,
} from "@/app/(app)/entries/_lib/action-helpers";

const SUPABASE = {} as ServerSupabaseClient;

describe("entry action-helpers branch coverage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.TMDB_API_KEY;
  });

  it("normalizes optional text and entry photos", () => {
    expect(normalizeOptionalText(undefined)).toBeNull();
    expect(normalizeOptionalText("   ")).toBeNull();
    expect(normalizeOptionalText("  Cinema  ")).toBe("Cinema");
    expect(
      normalizeEntryPhotos([
        { storage_path: "user/1.jpg", caption: "  Nice  " },
        { storage_path: "user/2.jpg", caption: "   " },
      ]),
    ).toEqual([
      { storage_path: "user/1.jpg", caption: "Nice" },
      { storage_path: "user/2.jpg", caption: null },
    ]);
  });

  it("resolves movie ID for TMDB enrichment, fallback, invalid payload, and upsert errors", async () => {
    process.env.TMDB_API_KEY = "test-key";

    const invalidTmdb = await resolveMovieIdForEntry(
      {
        tmdbMovie: {
          tmdbId: -1,
          title: "",
          originalTitle: null,
          year: null,
          genres: [],
          runtimeMin: null,
          overview: null,
          posterPath: null,
        },
      },
      undefined,
      SUPABASE,
    );
    expect(invalidTmdb.movieId).toBeNull();
    expect(invalidTmdb.error).toBeTruthy();

    // Enriches via getTmdbMovieDetails when fields are missing
    mockGetTmdbMovieDetails.mockResolvedValueOnce({
      tmdbId: 550,
      mediaType: "movie",
      title: "Fight Club",
      originalTitle: "Fight Club",
      year: 1999,
      genres: ["Drama"],
      runtimeMin: 139,
      overview: "Enriched",
      posterPath: "/p.jpg",
      imdbId: "tt0137523",
      tmdbRating: 8.4,
    });
    mockUpsertCachedMovie.mockResolvedValueOnce("movie-1");

    const enriched = await resolveMovieIdForEntry(
      {
        tmdbMovie: {
          tmdbId: 550,
          title: "Fight Club",
          originalTitle: null,
          year: 1999,
          genres: [],
          runtimeMin: null,
          overview: null,
          posterPath: null,
        },
      },
      undefined,
      SUPABASE,
    );
    expect(enriched).toEqual({ movieId: "movie-1", error: null });
    expect(mockGetTmdbMovieDetails).toHaveBeenCalledTimes(1);

    // Falls back gracefully when getTmdbMovieDetails throws and handles non-Error upsert rejection
    mockGetTmdbMovieDetails.mockRejectedValueOnce(new Error("TMDB 503"));
    mockUpsertCachedMovie.mockRejectedValueOnce("unexpected string error");
    const tmdbFail = await resolveMovieIdForEntry(
      {
        tmdbMovie: {
          tmdbId: 551,
          title: "Fallback",
          originalTitle: null,
          year: 2020,
          genres: [],
          runtimeMin: null,
          overview: null,
          posterPath: null,
        },
      },
      undefined,
      SUPABASE,
    );
    expect(tmdbFail).toEqual({
      movieId: null,
      error: "Failed to save TMDB movie.",
    });
  });

  it("resolves manual movies, handles invalid manual input, upsert errors, and missing movie", async () => {
    const invalidManual = await resolveMovieIdForEntry(
      { manualMovie: { title: "   " } },
      undefined,
      SUPABASE,
    );
    expect(invalidManual.movieId).toBeNull();
    expect(invalidManual.error).toBeTruthy();

    mockUpsertCachedMovie.mockResolvedValueOnce("manual-1");
    const okManual = await resolveMovieIdForEntry(
      { manualMovie: { title: "My Indie Film", year: 2026 } },
      undefined,
      SUPABASE,
    );
    expect(okManual).toEqual({ movieId: "manual-1", error: null });

    mockUpsertCachedMovie.mockRejectedValueOnce(new Error("DB write failed"));
    const errManual = await resolveMovieIdForEntry(
      { manualMovie: { title: "My Indie Film" } },
      undefined,
      SUPABASE,
    );
    expect(errManual).toEqual({ movieId: null, error: "DB write failed" });

    mockUpsertCachedMovie.mockRejectedValueOnce("non-error");
    const nonErrManual = await resolveMovieIdForEntry(
      { manualMovie: { title: "My Indie Film" } },
      undefined,
      SUPABASE,
    );
    expect(nonErrManual).toEqual({
      movieId: null,
      error: "Failed to save manual movie.",
    });

    const missing = await resolveMovieIdForEntry({}, undefined, SUPABASE);
    expect(missing.movieId).toBeNull();
    expect(missing.error).toMatch(/select a movie/i);
  });
});
