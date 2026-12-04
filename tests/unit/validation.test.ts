import { describe, expect, it } from "vitest";
import { RATING_MAX, RATING_MIN, RATING_STEP } from "@/lib/config";
import {
  type ManualMovieInput,
  entryFormSchema,
  manualMovieSchema,
  ratingScoreSchema,
} from "@/lib/validation/entry";

describe("rating config constants", () => {
  it("defines 0..10 range with 0.5 step", () => {
    expect(RATING_MIN).toBe(0);
    expect(RATING_MAX).toBe(10);
    expect(RATING_STEP).toBe(0.5);
  });
});

describe("ratingScoreSchema", () => {
  it("accepts 0, 0.5, 8.5, 10 and rejects -0.5, 10.5, 7.3", () => {
    expect(ratingScoreSchema.safeParse(0).success).toBe(true);
    expect(ratingScoreSchema.safeParse(0.5).success).toBe(true);
    expect(ratingScoreSchema.safeParse(8.5).success).toBe(true);
    expect(ratingScoreSchema.safeParse(10).success).toBe(true);

    expect(ratingScoreSchema.safeParse(7.3).success).toBe(false);
    expect(ratingScoreSchema.safeParse(-0.5).success).toBe(false);
    expect(ratingScoreSchema.safeParse(10.5).success).toBe(false);
  });

  it("accepts every 0.5 increment from 0 to 10", () => {
    for (let value = RATING_MIN; value <= RATING_MAX; value += RATING_STEP) {
      expect(ratingScoreSchema.safeParse(value).success).toBe(true);
    }
  });

  it("rejects NaN, Infinity, -Infinity, and non-numeric values", () => {
    expect(ratingScoreSchema.safeParse(Number.NaN).success).toBe(false);
    expect(ratingScoreSchema.safeParse(Number.POSITIVE_INFINITY).success).toBe(
      false,
    );
    expect(ratingScoreSchema.safeParse(Number.NEGATIVE_INFINITY).success).toBe(
      false,
    );
    expect(ratingScoreSchema.safeParse("8.5").success).toBe(false);
    expect(ratingScoreSchema.safeParse(null).success).toBe(false);
    expect(ratingScoreSchema.safeParse(undefined).success).toBe(false);
  });
});

describe("manualMovieSchema", () => {
  it("accepts minimal and full manual movie inputs", () => {
    const minimal: ManualMovieInput = { title: "  In the Mood for Love  " };
    const parsedMinimal = manualMovieSchema.safeParse(minimal);
    expect(parsedMinimal.success).toBe(true);
    if (parsedMinimal.success) {
      expect(parsedMinimal.data.title).toBe("In the Mood for Love");
    }

    const full = manualMovieSchema.safeParse({
      title: "Parasite",
      year: 2019,
      runtimeMin: 132,
      genres: ["Drama", "Thriller"],
      overview:
        "Greed and class discrimination threaten a symbiotic relationship.",
      posterStoragePath: "posters/parasite.jpg",
    });
    expect(full.success).toBe(true);
  });

  it("rejects empty title, invalid year, and non-positive runtime", () => {
    expect(manualMovieSchema.safeParse({ title: "" }).success).toBe(false);
    expect(manualMovieSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(
      manualMovieSchema.safeParse({ title: "Test", year: 1700 }).success,
    ).toBe(false);
    expect(
      manualMovieSchema.safeParse({ title: "Test", year: 2020.5 }).success,
    ).toBe(false);
    expect(
      manualMovieSchema.safeParse({ title: "Test", runtimeMin: 0 }).success,
    ).toBe(false);
  });
});

describe("entryFormSchema", () => {
  it("accepts a valid diary entry and defaults blind_rating to false", () => {
    const result = entryFormSchema.safeParse({
      watched_on: "2026-12-04",
      watched_where: "Living room",
      occasion: "Friday movie night",
      shared_note: "Great cinematography",
      score: 9.5,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.blind_rating).toBe(false);
      expect(result.data.score).toBe(9.5);
    }
  });

  it("rejects invalid rating scores inside entryFormSchema", () => {
    const result = entryFormSchema.safeParse({
      watched_on: "2026-12-04",
      score: 7.3,
    });
    expect(result.success).toBe(false);
  });

  it("accepts leap-day 2024-02-29 and rejects invalid calendar dates", () => {
    expect(
      entryFormSchema.safeParse({ watched_on: "2024-02-29" }).success,
    ).toBe(true);

    const invalidDates = [
      "2026-02-30",
      "2026-02-29",
      "2026-13-01",
      "2026-00-10",
      "2026-01-00",
      "2026/12/04",
      "2026-12-04T00:00:00Z",
      "",
    ];

    for (const watched_on of invalidDates) {
      expect(entryFormSchema.safeParse({ watched_on }).success).toBe(false);
    }
  });
});
