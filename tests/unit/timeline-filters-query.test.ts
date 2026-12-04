// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import {
  getTimelineEntries,
  parseTimelineSearchParams,
  type RawEntryRecord,
} from "@/lib/entries";
import type { Database } from "@/types/database";

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const PARTNER_ID = "22222222-2222-4222-8222-222222222222";

function makeRawEntry(
  id: string,
  options: {
    title: string;
    originalTitle?: string | null;
    watchedOn: string;
    genres: string[];
    blindRating?: boolean;
    ownerScore?: number | null;
    partnerScore?: number | null;
  },
): RawEntryRecord {
  const ratings: RawEntryRecord["ratings"] = [];

  if (options.ownerScore !== undefined && options.ownerScore !== null) {
    ratings.push({
      id: `rating-owner-${id}`,
      entry_id: id,
      user_id: OWNER_ID,
      score: options.ownerScore,
      note: "Owner note",
      updated_at: `${options.watchedOn}T21:00:00.000Z`,
      profile: {
        id: OWNER_ID,
        display_name: "Owner",
        avatar_url: null,
        accent_color: "#C26B4A",
      },
    });
  }

  if (options.partnerScore !== undefined && options.partnerScore !== null) {
    ratings.push({
      id: `rating-partner-${id}`,
      entry_id: id,
      user_id: PARTNER_ID,
      score: options.partnerScore,
      note: "Secret partner note",
      updated_at: `${options.watchedOn}T21:05:00.000Z`,
      profile: {
        id: PARTNER_ID,
        display_name: "Partner",
        avatar_url: null,
        accent_color: "#4A7C7C",
      },
    });
  }

  return {
    id,
    movie_id: `movie-${id}`,
    watched_on: options.watchedOn,
    watched_where: "Living room",
    occasion: null,
    shared_note: null,
    blind_rating: options.blindRating ?? false,
    created_by: OWNER_ID,
    created_at: `${options.watchedOn}T20:00:00.000Z`,
    updated_at: `${options.watchedOn}T20:00:00.000Z`,
    movie: {
      id: `movie-${id}`,
      tmdb_id: null,
      title: options.title,
      original_title: options.originalTitle ?? null,
      year: 2020,
      runtime_min: 110,
      genres: options.genres,
      overview: null,
      poster_path: null,
      poster_storage_path: null,
      created_at: `${options.watchedOn}T20:00:00.000Z`,
    },
    ratings,
  };
}

function makeMockSupabase(rows: RawEntryRecord[], userId = OWNER_ID) {
  const orderCreatedAt = vi.fn().mockResolvedValue({
    data: rows,
    error: null,
  });
  const orderWatchedOn = vi.fn(() => ({
    order: orderCreatedAt,
  }));
  const select = vi.fn(() => ({
    order: orderWatchedOn,
  }));
  const from = vi.fn(() => ({
    select,
  }));

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: userId } },
        error: null,
      }),
    },
    from,
  } as unknown as SupabaseClient<Database>;
}

const SAMPLE_ROWS: RawEntryRecord[] = [
  makeRawEntry("e-mood", {
    title: "In the Mood for Love",
    originalTitle: "花樣年華",
    watchedOn: "2026-12-04",
    genres: ["Drama", "Romance"],
    ownerScore: 9.5,
    partnerScore: 8.5, // avg 9.0, higherBy: me
  }),
  makeRawEntry("e-dune", {
    title: "Dune: Part Two",
    watchedOn: "2026-06-15",
    genres: ["Sci-Fi", "Adventure"],
    ownerScore: 7.0,
    partnerScore: 9.0, // avg 8.0, higherBy: partner
  }),
  makeRawEntry("e-past", {
    title: "Past Lives",
    watchedOn: "2025-11-20",
    genres: ["Drama", "Romance"],
    ownerScore: 8.0,
    partnerScore: 8.0, // avg 8.0, higherBy: tie
  }),
  makeRawEntry("e-blind-unrated", {
    title: "Blind Secret Film",
    watchedOn: "2026-01-10",
    genres: ["Mystery"],
    blindRating: true,
    ownerScore: null,
    partnerScore: 9.5, // hidden to owner! averageScore must be null
  }),
  makeRawEntry("e-blind-self-only", {
    title: "Blind Partner High",
    watchedOn: "2025-03-02",
    genres: ["Thriller"],
    blindRating: true,
    ownerScore: null,
    partnerScore: 2.0, // hidden to owner! higherBy: partner must NOT match
  }),
];

describe("getTimelineEntries filtering and blind-rating protection", () => {
  it("filters by q (case-insensitive against title and original_title)", async () => {
    const client = makeMockSupabase(SAMPLE_ROWS);

    const byTitle = await getTimelineEntries({ q: "dune" }, client);
    expect(byTitle.entries.map((e) => e.id)).toEqual(["e-dune"]);
    expect(byTitle.totalCount).toBe(1);

    const byOriginalTitle = await getTimelineEntries({ q: "花樣年華" }, client);
    expect(byOriginalTitle.entries.map((e) => e.id)).toEqual(["e-mood"]);
  });

  it("filters by watched year using timezone-safe parseIsoDate", async () => {
    const client = makeMockSupabase(SAMPLE_ROWS);

    const res2025 = await getTimelineEntries({ year: 2025 }, client);
    expect(res2025.entries.map((e) => e.id)).toEqual([
      "e-past",
      "e-blind-self-only",
    ]);
    expect(res2025.totalCount).toBe(2);
  });

  it("filters by genre case-insensitively", async () => {
    const client = makeMockSupabase(SAMPLE_ROWS);

    const res = await getTimelineEntries({ genre: "sci-fi" }, client);
    expect(res.entries.map((e) => e.id)).toEqual(["e-dune"]);
  });

  it("filters by minScore and maxScore against visible averageScore without leaking hidden blind ratings", async () => {
    const client = makeMockSupabase(SAMPLE_ROWS);

    // Blind Secret Film has partnerScore 9.5 (hidden to owner), so visible averageScore is null.
    // Filtering minScore: 8.5 must return ONLY In the Mood for Love (9.0), NEVER Blind Secret Film!
    const highScores = await getTimelineEntries({ minScore: 8.5 }, client);
    expect(highScores.entries.map((e) => e.id)).toEqual(["e-mood"]);

    // Filtering maxScore: 5.0 must NOT return Blind Partner High (partnerScore 2.0 is hidden)
    const lowScores = await getTimelineEntries({ maxScore: 5.0 }, client);
    expect(lowScores.entries).toEqual([]);

    const bandScores = await getTimelineEntries(
      { minScore: 8.0, maxScore: 8.0 },
      client,
    );
    expect(bandScores.entries.map((e) => e.id)).toEqual(["e-dune", "e-past"]);
  });

  it("filters by higherBy ('me', 'partner', 'tie') only when both scores are visible", async () => {
    const client = makeMockSupabase(SAMPLE_ROWS);

    const higherMe = await getTimelineEntries({ higherBy: "me" }, client);
    expect(higherMe.entries.map((e) => e.id)).toEqual(["e-mood"]);

    const higherPartner = await getTimelineEntries(
      { higherBy: "partner" },
      client,
    );
    expect(higherPartner.entries.map((e) => e.id)).toEqual(["e-dune"]);

    const tied = await getTimelineEntries({ higherBy: "tie" }, client);
    expect(tied.entries.map((e) => e.id)).toEqual(["e-past"]);
  });

  it("paginates filtered results accurately and returns full availableYears and availableGenres facets", async () => {
    const client = makeMockSupabase(SAMPLE_ROWS);

    const page2 = await getTimelineEntries(
      { year: 2026, page: 2, pageSize: 2 },
      client,
    );
    expect(page2.totalCount).toBe(3);
    expect(page2.totalPages).toBe(2);
    expect(page2.page).toBe(2);
    expect(page2.entries.map((e) => e.id)).toEqual(["e-blind-unrated"]);

    // Facets reflect all diary entries, not just the filtered slice
    expect(page2.availableYears).toEqual([2026, 2025]);
    expect(page2.availableGenres).toEqual([
      "Adventure",
      "Drama",
      "Mystery",
      "Romance",
      "Sci-Fi",
      "Thriller",
    ]);
  });
});

describe("parseTimelineSearchParams", () => {
  it("sanitizes valid and invalid search params safely", () => {
    expect(
      parseTimelineSearchParams({
        page: "2",
        q: "  mood  ",
        year: "2026",
        genre: "Drama",
        minScore: "7.5",
        maxScore: "9.5",
        higherBy: "partner",
      }),
    ).toEqual({
      page: 2,
      q: "mood",
      year: 2026,
      genre: "Drama",
      minScore: 7.5,
      maxScore: 9.5,
      higherBy: "partner",
    });

    expect(
      parseTimelineSearchParams({
        page: "-3",
        q: "   ",
        year: "not-a-year",
        genre: "",
        minScore: "99",
        maxScore: "-1",
        higherBy: "stranger",
      }),
    ).toEqual({
      page: 1,
      q: undefined,
      year: undefined,
      genre: undefined,
      minScore: undefined,
      maxScore: undefined,
      higherBy: undefined,
    });
  });
});
