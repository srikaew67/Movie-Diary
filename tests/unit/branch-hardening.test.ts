// @vitest-environment node

import { describe, expect, it } from "vitest";

import { parseTimelineSearchParams } from "@/lib/entries/filters";
import { attachExploreStatuses } from "@/lib/explore-status";
import { computeRecapHighlights } from "@/lib/recap";
import {
  buildDiaryStoragePath,
  isSafeDiaryStoragePath,
} from "@/lib/storage-shared";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient as createBrowserSupabaseClient } from "@/lib/supabase/client";
import { updateSession } from "@/lib/supabase/middleware";
import {
  buildImdbUrl,
  getTmdbPosterUrl,
  normalizeImdbId,
} from "@/lib/tmdb/client";
import { computeCropRect, computeResizedDimensions } from "@/lib/image-crop";
import {
  getLocalizedPasswordIssueMessage,
  getPasswordValidationErrorMessage,
  resolveSafeNextUrl,
  validatePasswordPair,
} from "@/lib/password";
import {
  parseBrowserCookies,
  serializeBrowserCookie,
} from "@/lib/supabase/session-cookie";

describe("session-cookie edge branches", () => {
  it("parses empty, malformed, quoted, and bad-percent-encoded cookies", () => {
    expect(parseBrowserCookies("")).toEqual([]);
    expect(
      parseBrowserCookies(
        'noequals; =emptyname; a="hello%20world"; bad=%E0%A4%A; plain=ok',
      ),
    ).toEqual([
      { name: "a", value: "hello world" },
      { name: "bad", value: "%E0%A4%A" },
      { name: "plain", value: "ok" },
    ]);
  });

  it("serializes all cookie attribute variants", () => {
    const expires = new Date("2027-01-01T00:00:00Z");
    expect(
      serializeBrowserCookie("sb", "v1", {
        maxAge: 60.8,
        domain: "example.com",
        path: "/",
        expires,
        sameSite: true,
        secure: true,
        partitioned: true,
      }),
    ).toBe(
      `sb=v1; Max-Age=60; Domain=example.com; Path=/; Expires=${expires.toUTCString()}; SameSite=Strict; Secure; Partitioned`,
    );

    expect(
      serializeBrowserCookie("sb", "v2", { sameSite: "strict" }),
    ).toContain("SameSite=Strict");
    expect(serializeBrowserCookie("sb", "v3", { sameSite: "none" })).toContain(
      "SameSite=None",
    );
    expect(serializeBrowserCookie("sb", "v4", { sameSite: "lax" })).toContain(
      "SameSite=Lax",
    );
    expect(
      serializeBrowserCookie("sb", "v5", { sameSite: false }),
    ).not.toContain("SameSite=");
  });
});

describe("password utility edge branches", () => {
  it("covers all validation issues, error messages, localized messages, and safe next URLs", () => {
    expect(validatePasswordPair("short", "short")).toBe("too_short");
    expect(validatePasswordPair("a".repeat(129), "a".repeat(129))).toBe(
      "too_long",
    );
    expect(validatePasswordPair("longenough1", "different1")).toBe("mismatch");
    expect(
      validatePasswordPair("samepass1", "samepass1", "samepass1"),
    ).toBe("same_as_current");
    expect(validatePasswordPair("validpass1", "validpass1")).toBeNull();

    const localized = {
      passwordTooShort: "short",
      passwordTooLong: "long",
      passwordMismatch: "mismatch",
      passwordSameAsCurrent: "same",
    };

    for (const issue of [
      "too_short",
      "too_long",
      "mismatch",
      "same_as_current",
    ] as const) {
      expect(getPasswordValidationErrorMessage(issue).length).toBeGreaterThan(
        0,
      );
      expect(getLocalizedPasswordIssueMessage(issue, localized)).toBeTruthy();
    }

    expect(
      resolveSafeNextUrl("/settings?tab=app", "https://app.test/auth/callback")
        .pathname,
    ).toBe("/settings");
    expect(
      resolveSafeNextUrl("//evil.com", "https://app.test/auth/callback")
        .pathname,
    ).toBe("/reset-password");
    expect(
      resolveSafeNextUrl(
        "https://evil.com/x",
        "https://app.test/auth/callback",
      ).pathname,
    ).toBe("/reset-password");
    expect(
      resolveSafeNextUrl(null, "https://app.test/auth/callback").pathname,
    ).toBe("/reset-password");
  });
});

describe("image-crop geometry edge branches", () => {
  it("handles free aspect, non-finite inputs, and resize bounds", () => {
    expect(
      computeCropRect(800, 600, {
        aspect: "free",
        zoom: Number.NaN,
        offsetX: Number.NaN,
        offsetY: Number.NaN,
      }),
    ).toEqual({ sx: 0, sy: 0, sw: 800, sh: 600 });

    expect(
      computeCropRect(600, 1000, {
        aspect: "16:9",
        zoom: 2,
        offsetX: -2,
        offsetY: 2,
      }).sw,
    ).toBe(300);

    expect(computeResizedDimensions(400, 300, null)).toEqual({
      width: 400,
      height: 300,
    });
    expect(computeResizedDimensions(400, 300, 0)).toEqual({
      width: 400,
      height: 300,
    });
    expect(computeResizedDimensions(400, 300, 1000)).toEqual({
      width: 400,
      height: 300,
    });
    expect(computeResizedDimensions(2000, 1000, 1000)).toEqual({
      width: 1000,
      height: 500,
    });
  });
});

describe("recap highlights, admin client, and timeline query parser branches", () => {
  it("handles empty recap highlights, tie-breaking busiest month, and admin client env checks", () => {
    const emptyStats = {
      totalMovies: 0,
      totalRuntimeMin: 0,
      moviesPerMonth: [],
      ownerAvg: null,
      partnerAvg: null,
      combinedAvg: null,
      tasteMatchPct: null,
      biggestDisagreements: [],
      top10Together: [],
      favoriteGenres: [],
      topPlaces: [],
    };
    expect(computeRecapHighlights([], emptyStats)).toEqual({
      topMovie: null,
      firstMovie: null,
      lastMovie: null,
      busiestMonth: null,
    });

    const entryA = {
      id: "e1",
      watched_on: "2026-03-01",
      created_at: "2026-03-01T10:00:00Z",
    } as Parameters<typeof computeRecapHighlights>[0][number];
    const entryB = {
      id: "e2",
      watched_on: "2026-03-01",
      created_at: "2026-03-01T08:00:00Z",
    } as Parameters<typeof computeRecapHighlights>[0][number];
    const highlights = computeRecapHighlights([entryA, entryB], {
      ...emptyStats,
      moviesPerMonth: [
        { month: "2026-05", label: "May", count: 3 },
        { month: "2026-02", label: "Feb", count: 3 },
        { month: "2026-01", label: "Jan", count: 1 },
      ],
    });
    expect(highlights.firstMovie?.id).toBe("e2");
    expect(highlights.lastMovie?.id).toBe("e1");
    expect(highlights.busiestMonth?.month).toBe("2026-02");

    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(createAdminClient()).toBeNull();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    expect(createAdminClient()).not.toBeNull();
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;

    expect(
      parseTimelineSearchParams({
        q: ["  dune  "],
        year: "2026",
        genre: "Sci-Fi",
        minScore: "3.5",
        maxScore: "5",
        page: "2",
      }),
    ).toEqual({
      q: "dune",
      year: 2026,
      genre: "Sci-Fi",
      minScore: 3.5,
      maxScore: 5,
      page: 2,
    });
    expect(
      parseTimelineSearchParams({
        q: "   ",
        year: "bad",
        minScore: "bad",
        maxScore: "bad",
        page: "0",
      }),
    ).toEqual({
      q: undefined,
      year: undefined,
      genre: undefined,
      minScore: undefined,
      maxScore: undefined,
      page: 1,
    });
  });

  it("covers TMDB URL/IMDb helpers, storage path helpers, and empty explore status attachment", async () => {
    expect(normalizeImdbId(null)).toBeNull();
    expect(normalizeImdbId("bad")).toBeNull();
    expect(normalizeImdbId("  TT0137523 ")).toBe("tt0137523");
    expect(buildImdbUrl("tt0137523")).toBe(
      "https://www.imdb.com/title/tt0137523/",
    );
    expect(buildImdbUrl("nope")).toBeNull();

    expect(getTmdbPosterUrl(null)).toBeNull();
    expect(getTmdbPosterUrl("   ")).toBeNull();
    expect(getTmdbPosterUrl("https://cdn.example.com/a.jpg")).toBe(
      "https://cdn.example.com/a.jpg",
    );
    expect(getTmdbPosterUrl("abc.jpg", "w342")).toBe(
      "https://image.tmdb.org/t/p/w342/abc.jpg",
    );

    expect(isSafeDiaryStoragePath("")).toBe(false);
    expect(isSafeDiaryStoragePath("/leading.jpg")).toBe(false);
    expect(isSafeDiaryStoragePath("a/../b.jpg")).toBe(false);
    expect(isSafeDiaryStoragePath("user/photos/1.webp")).toBe(true);
    expect(buildDiaryStoragePath("avatar", "u1", "image/png")).toMatch(
      /^u1\/avatars\/.*\.png$/,
    );
    expect(buildDiaryStoragePath("poster", "u1", "image/webp")).toMatch(
      /^u1\/posters\/.*\.webp$/,
    );
    expect(() => buildDiaryStoragePath("entry", "u1", "image/svg+xml")).toThrow(
      /Unsupported photo MIME type/,
    );

    expect(await attachExploreStatuses({} as never, [])).toEqual([]);

    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    expect(() => createBrowserSupabaseClient()).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL/,
    );
    await expect(updateSession({} as never)).rejects.toThrow(
      /NEXT_PUBLIC_SUPABASE_URL/,
    );
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevAnon === undefined)
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
  });
});
