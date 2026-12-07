import { z } from "zod";
import { RATING_MAX, RATING_MIN, RATING_STEP } from "@/lib/config";
import { isValidIsoDate } from "@/lib/date";
import { isSafeDiaryStoragePath, MAX_ENTRY_PHOTOS } from "@/lib/storage-shared";

function isValidRatingStep(score: number): boolean {
  const steps = score / RATING_STEP;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
}

/**
 * Validates a diary rating score against shared `RATING_MIN`, `RATING_MAX`,
 * and `RATING_STEP` constants.
 */
export const ratingScoreSchema = z
  .number()
  .refine(Number.isFinite, { message: "Rating must be a finite number" })
  .min(RATING_MIN, { message: `Rating must be at least ${RATING_MIN}` })
  .max(RATING_MAX, { message: `Rating must be at most ${RATING_MAX}` })
  .refine(isValidRatingStep, {
    message: `Rating must be in ${RATING_STEP} increments`,
  });

/**
 * Validates a `YYYY-MM-DD` calendar date string.
 */
export const watchedOnSchema = z.string().refine(isValidIsoDate, {
  message: "Watched date must be a valid YYYY-MM-DD calendar date",
});

/**
 * Validates a TMDB movie payload passed from search results into server actions.
 */
export const tmdbMovieInputSchema = z.object({
  tmdbId: z.number().int().positive(),
  mediaType: z.enum(["movie", "tv"]).optional(),
  title: z.string().trim().min(1, "Movie title is required").max(300),
  originalTitle: z.string().trim().max(300).nullable(),
  year: z.number().int().min(1888).max(2100).nullable(),
  genres: z.array(z.string().trim().min(1)).default([]),
  runtimeMin: z.number().int().min(1).max(2000).nullable(),
  overview: z.string().trim().max(4000).nullable(),
  posterPath: z.string().trim().max(500).nullable(),
  imdbId: z.string().trim().max(32).nullable().optional(),
  tmdbRating: z.number().min(0).max(10).nullable().optional(),
});

/**
 * Validates a manually entered movie when TMDB search is unavailable or skipped.
 */
export const manualMovieSchema = z.object({
  mediaType: z.enum(["movie", "tv"]).optional(),
  title: z.string().trim().min(1, "Movie title is required").max(300),
  year: z.number().int().min(1888).max(2100).nullable().optional(),
  runtimeMin: z.number().int().min(1).max(2000).nullable().optional(),
  genres: z.array(z.string().trim().min(1)).nullable().optional(),
  overview: z.string().trim().max(4000).nullable().optional(),
  posterStoragePath: z
    .string()
    .trim()
    .refine(isSafeDiaryStoragePath, {
      message: "Invalid poster storage path",
    })
    .nullable()
    .optional(),
});

export type ManualMovieInput = z.infer<typeof manualMovieSchema>;

/**
 * Validates a single private entry photo payload (`storage_path` + optional `caption`).
 */
export const entryPhotoInputSchema = z.object({
  storage_path: z.string().trim().refine(isSafeDiaryStoragePath, {
    message: "Invalid photo storage path",
  }),
  caption: z.string().trim().max(300).nullable().optional(),
});

export type EntryPhotoInput = z.infer<typeof entryPhotoInputSchema>;

/**
 * Validates diary entry creation and edit payloads.
 */
export const entryFormSchema = z.object({
  movie_id: z.string().uuid().optional(),
  watchlist_id: z.string().uuid().nullable().optional(),
  watched_on: watchedOnSchema,
  watched_where: z.string().trim().max(200).nullable().optional(),
  occasion: z.string().trim().max(200).nullable().optional(),
  shared_note: z.string().trim().max(5000).nullable().optional(),
  blind_rating: z.boolean().default(false),
  score: ratingScoreSchema.nullable().optional(),
  rating_note: z.string().trim().max(2000).nullable().optional(),
  photos: z.array(entryPhotoInputSchema).max(MAX_ENTRY_PHOTOS).default([]),
});

export type EntryFormInput = z.infer<typeof entryFormSchema>;
