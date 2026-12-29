// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireAllowlistedApiUser,
  mockGetExploreDetails,
  mockSearchTmdbMovies,
  mockCreateClient,
  mockIsUserAllowlisted,
  mockRevalidatePath,
  mockUpsertCachedMovie,
} = vi.hoisted(() => ({
  mockRequireAllowlistedApiUser: vi.fn(),
  mockGetExploreDetails: vi.fn(),
  mockSearchTmdbMovies: vi.fn(),
  mockCreateClient: vi.fn(),
  mockIsUserAllowlisted: vi.fn(),
  mockRevalidatePath: vi.fn(),
  mockUpsertCachedMovie: vi.fn(),
}));

vi.mock("@/lib/supabase/api-auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase/api-auth")>(
    "@/lib/supabase/api-auth",
  );
  return {
    ...actual,
    requireAllowlistedApiUser: () => mockRequireAllowlistedApiUser(),
  };
});

vi.mock("@/lib/tmdb", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tmdb")>(
    "@/lib/tmdb",
  );
  return {
    ...actual,
    getExploreDetails: (...args: unknown[]) => mockGetExploreDetails(...args),
    searchTmdbMovies: (...args: unknown[]) => mockSearchTmdbMovies(...args),
  };
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("@/lib/supabase/allowlist", () => ({
  isUserAllowlisted: (...args: unknown[]) => mockIsUserAllowlisted(...args),
}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("@/lib/movies", () => ({
  upsertCachedMovie: (...args: unknown[]) => mockUpsertCachedMovie(...args),
}));

import { GET as getTmdbDetails } from "@/app/api/tmdb/details/route";
import { GET as getTmdbSearch } from "@/app/api/tmdb/search/route";
import { resetPasswordAction } from "@/app/(auth)/reset-password/actions";
import { TmdbUnavailableError } from "@/lib/tmdb";
import { addToWatchlist, removeFromWatchlist } from "@/lib/watchlist";
import type { Database } from "@/types/database";

describe("TMDB details and search API route branches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAllowlistedApiUser.mockResolvedValue({
      supabase: {},
      user: { id: "u1" },
    });
  });

  it("covers /api/tmdb/details auth, validation, runtime null/present, 503, and 500", async () => {
    mockRequireAllowlistedApiUser.mockResolvedValueOnce(
      NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    );
    expect(
      (await getTmdbDetails(new Request("http://localhost/api/tmdb/details")))
        .status,
    ).toBe(401);

    expect(
      (
        await getTmdbDetails(
          new Request("http://localhost/api/tmdb/details?id=-1&type=invalid"),
        )
      ).status,
    ).toBe(400);

    mockGetExploreDetails.mockResolvedValueOnce({
      runtimeMin: 125,
      overview: "Good",
    });
    const okWithRuntime = await getTmdbDetails(
      new Request("http://localhost/api/tmdb/details?id=550&type=movie"),
    );
    expect(okWithRuntime.status).toBe(200);
    expect(await okWithRuntime.json()).toEqual({
      overview: "Good",
      runtime: "2h 5m",
    });

    mockGetExploreDetails.mockResolvedValueOnce({
      runtimeMin: null,
      overview: null,
    });
    const okNoRuntime = await getTmdbDetails(
      new Request("http://localhost/api/tmdb/details?id=550&type=tv"),
    );
    expect(await okNoRuntime.json()).toEqual({
      overview: null,
      runtime: null,
    });

    mockGetExploreDetails.mockRejectedValueOnce(
      new TmdbUnavailableError("Down"),
    );
    expect(
      (
        await getTmdbDetails(
          new Request("http://localhost/api/tmdb/details?id=550&type=movie"),
        )
      ).status,
    ).toBe(503);

    mockGetExploreDetails.mockRejectedValueOnce(new Error("Boom"));
    expect(
      (
        await getTmdbDetails(
          new Request("http://localhost/api/tmdb/details?id=550&type=movie"),
        )
      ).status,
    ).toBe(500);
  });

  it("covers /api/tmdb/search auth, missing/long/empty query, type variants, 503, and 500", async () => {
    mockRequireAllowlistedApiUser.mockResolvedValueOnce(
      NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    );
    expect(
      (await getTmdbSearch(new Request("http://localhost/api/tmdb/search")))
        .status,
    ).toBe(401);

    expect(
      (await getTmdbSearch(new Request("http://localhost/api/tmdb/search")))
        .status,
    ).toBe(400);

    expect(
      (
        await getTmdbSearch(
          new Request(
            `http://localhost/api/tmdb/search?q=${"a".repeat(201)}`,
          ),
        )
      ).status,
    ).toBe(400);

    const emptyRes = await getTmdbSearch(
      new Request("http://localhost/api/tmdb/search?q=%20%20"),
    );
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({ results: [] });

    mockSearchTmdbMovies.mockResolvedValueOnce([{ tmdbId: 1 }]);
    const tvRes = await getTmdbSearch(
      new Request("http://localhost/api/tmdb/search?q=andor&type=tv"),
    );
    expect(tvRes.status).toBe(200);
    expect(mockSearchTmdbMovies).toHaveBeenCalledWith("andor", "en", "tv");

    mockSearchTmdbMovies.mockResolvedValueOnce([]);
    await getTmdbSearch(
      new Request("http://localhost/api/tmdb/search?q=dune&type=all"),
    );
    expect(mockSearchTmdbMovies).toHaveBeenCalledWith("dune", "en", "all");

    mockSearchTmdbMovies.mockRejectedValueOnce(
      new TmdbUnavailableError("Rate limited"),
    );
    expect(
      (
        await getTmdbSearch(
          new Request("http://localhost/api/tmdb/search?q=dune"),
        )
      ).status,
    ).toBe(503);

    mockSearchTmdbMovies.mockRejectedValueOnce(new Error("Unknown"));
    expect(
      (
        await getTmdbSearch(
          new Request("http://localhost/api/tmdb/search?q=dune"),
        )
      ).status,
    ).toBe(500);
  });
});

describe("resetPasswordAction branches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("handles validation, expired session, non-allowlisted, update error, and success", async () => {
    expect(
      await resetPasswordAction({
        newPassword: "short",
        confirmPassword: "short",
      }),
    ).toEqual({
      error: "Password must be at least 8 characters.",
      success: false,
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: null }, error: null }),
      },
    });
    expect(
      (
        await resetPasswordAction({
          newPassword: "validpass1",
          confirmPassword: "validpass1",
        })
      ).error,
    ).toMatch(/expired/i);

    const updateUser = vi.fn();
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "u1" } }, error: null }),
        updateUser,
      },
    });
    mockIsUserAllowlisted.mockResolvedValueOnce(false);
    expect(
      (
        await resetPasswordAction({
          newPassword: "validpass1",
          confirmPassword: "validpass1",
        })
      ).error,
    ).toMatch(/not authorized/i);

    mockIsUserAllowlisted.mockResolvedValueOnce(true);
    updateUser.mockResolvedValueOnce({ error: { message: "" } });
    expect(
      await resetPasswordAction({
        newPassword: "validpass1",
        confirmPassword: "validpass1",
      }),
    ).toEqual({ error: "Could not update password.", success: false });

    mockIsUserAllowlisted.mockResolvedValueOnce(true);
    updateUser.mockResolvedValueOnce({ error: null });
    expect(
      await resetPasswordAction({
        newPassword: "validpass1",
        confirmPassword: "validpass1",
      }),
    ).toEqual({ error: null, success: true });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
  });
});

describe("watchlist lib error branches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpsertCachedMovie.mockResolvedValue("movie-1");
  });

  it("throws descriptive errors when existing lookup, insert, or delete fails", async () => {
    const existingErrClient = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            is: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: null,
                error: { message: "lookup error" },
              }),
            })),
          })),
        })),
      })),
    } as unknown as SupabaseClient<Database>;

    await expect(
      addToWatchlist(
        { movie: { title: "Film" }, addedBy: "u1" },
        existingErrClient,
      ),
    ).rejects.toThrow(/lookup error/);

    const insertErrClient = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            is: vi.fn(() => ({
              maybeSingle: vi
                .fn()
                .mockResolvedValue({ data: null, error: null }),
            })),
          })),
        })),
        insert: vi.fn(() => ({
          select: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      })),
    } as unknown as SupabaseClient<Database>;

    await expect(
      addToWatchlist(
        { movie: { title: "Film" }, addedBy: "u1", note: "   " },
        insertErrClient,
      ),
    ).rejects.toThrow(/Missing inserted id/);

    const deleteErrClient = {
      from: vi.fn(() => ({
        delete: vi.fn(() => ({
          eq: vi.fn().mockResolvedValue({ error: { message: "delete boom" } }),
        })),
      })),
    } as unknown as SupabaseClient<Database>;

    await expect(
      removeFromWatchlist("wl-1", deleteErrClient),
    ).rejects.toThrow(/delete boom/);
  });
});
