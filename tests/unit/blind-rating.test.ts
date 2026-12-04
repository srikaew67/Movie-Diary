import { describe, expect, it } from "vitest";

import { redactBlindPartnerRating, type RawEntryRecord } from "@/lib/entries";

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const PARTNER_ID = "22222222-2222-4222-8222-222222222222";
const ENTRY_ID = "33333333-3333-4333-8333-333333333333";
const MOVIE_ID = "44444444-4444-4444-8444-444444444444";

const baseMovie = {
  id: MOVIE_ID,
  tmdb_id: 550,
  title: "Fight Club",
  original_title: "Fight Club",
  year: 1999,
  runtime_min: 139,
  genres: ["Drama"],
  overview: "An insomniac office worker forms an underground fight club.",
  poster_path: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg",
  poster_storage_path: null,
  created_at: "2026-12-01T00:00:00Z",
};

const partnerRatingRow = {
  id: "55555555-5555-4555-8555-555555555555",
  entry_id: ENTRY_ID,
  user_id: PARTNER_ID,
  score: 9.0,
  note: "Loved the twist and sound design.",
  updated_at: "2026-12-04T20:00:00Z",
  profile: {
    id: PARTNER_ID,
    display_name: "Partner",
    avatar_url: null,
    accent_color: "#2b6b73",
  },
};

const ownerRatingRow = {
  id: "66666666-6666-4666-8666-666666666666",
  entry_id: ENTRY_ID,
  user_id: OWNER_ID,
  score: 7.5,
  note: "Sharp editing, a bit cynical.",
  updated_at: "2026-12-04T20:10:00Z",
  profile: {
    id: OWNER_ID,
    display_name: "Owner",
    avatar_url: null,
    accent_color: "#a84b2f",
  },
};

function makeEntry(overrides: Partial<RawEntryRecord> = {}): RawEntryRecord {
  return {
    id: ENTRY_ID,
    movie_id: MOVIE_ID,
    watched_on: "2026-12-04",
    watched_where: "Living room",
    occasion: "Friday film night",
    shared_note: "Great popcorn night.",
    blind_rating: true,
    created_by: OWNER_ID,
    created_at: "2026-12-04T19:00:00Z",
    updated_at: "2026-12-04T19:00:00Z",
    movie: baseMovie,
    ratings: [partnerRatingRow],
    ...overrides,
  };
}

describe("redactBlindPartnerRating", () => {
  it("hides partner score and note when blind_rating is true and current user has not rated", () => {
    const mockEntryWithPartnerRating = makeEntry({
      blind_rating: true,
      ratings: [partnerRatingRow],
    });

    const result = redactBlindPartnerRating(
      mockEntryWithPartnerRating,
      OWNER_ID,
    );

    expect(result.myRating).toBeNull();
    expect(result.partnerRating?.isHidden).toBe(true);
    expect(result.partnerRating?.score).toBeNull();
    expect(result.partnerRating?.note).toBeNull();
    expect(result.averageScore).toBeNull();
    expect(result.scoreDifference).toBeNull();
    expect(result.ratings).toHaveLength(1);
    expect(result.ratings[0]?.score).toBeNull();
    expect(result.ratings[0]?.note).toBeNull();
    expect(result.ratings[0]?.isHidden).toBe(true);
  });

  it("reveals partner score and note when blind_rating is true and current user has rated", () => {
    const entry = makeEntry({
      blind_rating: true,
      ratings: [partnerRatingRow, ownerRatingRow],
    });

    const result = redactBlindPartnerRating(entry, OWNER_ID);

    expect(result.myRating?.score).toBe(7.5);
    expect(result.myRating?.isHidden).toBe(false);
    expect(result.partnerRating?.isHidden).toBe(false);
    expect(result.partnerRating?.score).toBe(9.0);
    expect(result.partnerRating?.note).toBe(
      "Loved the twist and sound design.",
    );
    expect(result.averageScore).toBe(8.25);
    expect(result.scoreDifference).toBe(1.5);
  });

  it("reveals partner score and note when blind_rating is false even if current user has not rated", () => {
    const entry = makeEntry({
      blind_rating: false,
      ratings: [partnerRatingRow],
    });

    const result = redactBlindPartnerRating(entry, OWNER_ID);

    expect(result.myRating).toBeNull();
    expect(result.partnerRating?.isHidden).toBe(false);
    expect(result.partnerRating?.score).toBe(9.0);
    expect(result.partnerRating?.note).toBe(
      "Loved the twist and sound design.",
    );
    expect(result.averageScore).toBe(9.0);
    expect(result.scoreDifference).toBeNull();
  });

  it("handles entries where neither or only current user has rated", () => {
    const emptyEntry = makeEntry({ blind_rating: true, ratings: [] });
    const emptyResult = redactBlindPartnerRating(emptyEntry, OWNER_ID);

    expect(emptyResult.myRating).toBeNull();
    expect(emptyResult.partnerRating).toBeNull();
    expect(emptyResult.averageScore).toBeNull();
    expect(emptyResult.scoreDifference).toBeNull();

    const selfOnlyEntry = makeEntry({
      blind_rating: true,
      ratings: [ownerRatingRow],
    });
    const selfOnlyResult = redactBlindPartnerRating(selfOnlyEntry, OWNER_ID);

    expect(selfOnlyResult.myRating?.score).toBe(7.5);
    expect(selfOnlyResult.partnerRating).toBeNull();
    expect(selfOnlyResult.averageScore).toBe(7.5);
    expect(selfOnlyResult.scoreDifference).toBeNull();
  });
});
