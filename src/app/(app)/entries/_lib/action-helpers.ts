import { revalidatePath } from "next/cache";
import { z } from "zod";

import { upsertCachedMovie } from "@/lib/movies";
import { MAX_ENTRY_PHOTOS, removeDiaryMediaObjects } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { getTmdbMovieDetails, type TmdbMovieResult } from "@/lib/tmdb";
import {
  entryFormSchema,
  manualMovieSchema,
  ratingScoreSchema,
  tmdbMovieInputSchema,
  type EntryPhotoInput,
  type ManualMovieInput,
} from "@/lib/validation/entry";

export type EntryActionResult = {
  error: string | null;
  entryId?: string;
};

export interface CreateEntryActionInput {
  movie_id?: string;
  watchlist_id?: string | null;
  tmdbMovie?: TmdbMovieResult | null;
  manualMovie?: ManualMovieInput | null;
  watched_on: string;
  watched_where?: string | null;
  occasion?: string | null;
  shared_note?: string | null;
  blind_rating?: boolean;
  score?: number | null;
  rating_note?: string | null;
  photos?: EntryPhotoInput[];
}

export interface UpdateEntryActionInput {
  entryId: string;
  watched_on: string;
  watched_where?: string | null;
  occasion?: string | null;
  shared_note?: string | null;
  blind_rating?: boolean;
  photos?: EntryPhotoInput[];
  removed_photo_ids?: string[];
}

export interface UpsertMyRatingInput {
  entryId: string;
  score: number;
  note?: string | null;
}

export type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

export const uuidSchema = z.string().uuid("Invalid entry identifier");

export const entryUpdateSchema = entryFormSchema
  .pick({
    watched_on: true,
    watched_where: true,
    occasion: true,
    shared_note: true,
    blind_rating: true,
    photos: true,
  })
  .extend({
    removed_photo_ids: z
      .array(uuidSchema)
      .max(MAX_ENTRY_PHOTOS * 2)
      .default([]),
  });

export const upsertRatingSchema = z.object({
  entryId: uuidSchema,
  score: ratingScoreSchema,
  note: z.string().trim().max(2000).nullable().optional(),
});

export function normalizeOptionalText(value?: string | null): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function revalidateEntryPaths(entryId: string): void {
  revalidatePath("/");
  revalidatePath(`/entries/${entryId}`);
  revalidatePath("/stats");
  revalidatePath("/recap", "layout");
}

export async function requireAuthenticatedUser(
  unauthenticatedMessage: string,
): Promise<
  | { supabase: ServerSupabaseClient; userId: string; error: null }
  | { supabase: null; userId: null; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { supabase: null, userId: null, error: unauthenticatedMessage };
  }

  return { supabase, userId: user.id, error: null };
}

export async function rollbackCreatedEntry(
  supabase: ServerSupabaseClient,
  entryId: string,
): Promise<void> {
  try {
    await supabase.from("entries").delete().eq("id", entryId);
  } catch {
    // Best-effort cleanup so retrying entry creation stays idempotent.
  }
}

async function enrichTmdbMovieIfNeeded(
  tmdbMovie: TmdbMovieResult,
): Promise<TmdbMovieResult> {
  const needsDetails =
    tmdbMovie.runtimeMin === null ||
    !tmdbMovie.overview ||
    !tmdbMovie.imdbId ||
    tmdbMovie.tmdbRating == null;

  if (!needsDetails || !process.env.TMDB_API_KEY?.trim()) {
    return tmdbMovie;
  }

  try {
    return await getTmdbMovieDetails(
      tmdbMovie.tmdbId,
      "en",
      tmdbMovie.mediaType ?? "movie",
    );
  } catch {
    // Fall back gracefully to the search payload if TMDB details fail.
    return tmdbMovie;
  }
}

export async function resolveMovieIdForEntry(
  input: Pick<CreateEntryActionInput, "tmdbMovie" | "manualMovie">,
  parsedMovieId: string | undefined,
  supabase: ServerSupabaseClient,
): Promise<{ movieId: string | null; error: string | null }> {
  if (parsedMovieId) {
    return { movieId: parsedMovieId, error: null };
  }

  if (input.tmdbMovie) {
    const parsedTmdb = tmdbMovieInputSchema.safeParse(input.tmdbMovie);
    if (!parsedTmdb.success) {
      return {
        movieId: null,
        error:
          parsedTmdb.error.issues[0]?.message ?? "Invalid TMDB movie data.",
      };
    }

    const movieToCache = await enrichTmdbMovieIfNeeded(parsedTmdb.data);
    try {
      const movieId = await upsertCachedMovie(movieToCache, supabase);
      return { movieId, error: null };
    } catch (error) {
      return {
        movieId: null,
        error:
          error instanceof Error ? error.message : "Failed to save TMDB movie.",
      };
    }
  }

  if (input.manualMovie) {
    const parsedManual = manualMovieSchema.safeParse(input.manualMovie);
    if (!parsedManual.success) {
      return {
        movieId: null,
        error:
          parsedManual.error.issues[0]?.message ??
          "Please enter a valid movie title.",
      };
    }

    try {
      const movieId = await upsertCachedMovie(parsedManual.data, supabase);
      return { movieId, error: null };
    } catch (error) {
      return {
        movieId: null,
        error:
          error instanceof Error
            ? error.message
            : "Failed to save manual movie.",
      };
    }
  }

  return {
    movieId: null,
    error: "Please select a movie from search or enter movie details manually.",
  };
}

export function buildEntryPhotoInsertRows(
  entryId: string,
  photos: EntryPhotoInput[],
) {
  return photos.map((photo) => ({
    entry_id: entryId,
    storage_path: photo.storage_path,
    caption: normalizeOptionalText(photo.caption),
  }));
}

export async function validateUpdateEntryPhotos(
  supabase: ServerSupabaseClient,
  entryId: string,
  removedPhotoIds: string[],
  newPhotos: EntryPhotoInput[],
): Promise<{
  photosToRemove: Array<{ id: string; storage_path: string }>;
  error: string | null;
}> {
  const removedIdSet = new Set(removedPhotoIds);
  if (removedIdSet.size === 0 && newPhotos.length === 0) {
    return { photosToRemove: [], error: null };
  }

  const { data: existingPhotos, error: existingPhotosError } = await supabase
    .from("entry_photos")
    .select("id, storage_path")
    .eq("entry_id", entryId);

  if (existingPhotosError) {
    return { photosToRemove: [], error: existingPhotosError.message };
  }

  const currentRows = existingPhotos ?? [];
  const photosToRemove = currentRows.filter((photo) =>
    removedIdSet.has(photo.id),
  );
  const remainingCount = currentRows.length - photosToRemove.length;

  if (remainingCount + newPhotos.length > MAX_ENTRY_PHOTOS) {
    return {
      photosToRemove: [],
      error: `You can attach up to ${MAX_ENTRY_PHOTOS} photos per entry.`,
    };
  }

  return { photosToRemove, error: null };
}

export async function applyEntryPhotoChanges(
  supabase: ServerSupabaseClient,
  entryId: string,
  photosToRemove: Array<{ id: string; storage_path: string }>,
  newPhotos: EntryPhotoInput[],
): Promise<string | null> {
  if (photosToRemove.length > 0) {
    const removeIds = photosToRemove.map((photo) => photo.id);
    const { error: deletePhotosError } = await supabase
      .from("entry_photos")
      .delete()
      .eq("entry_id", entryId)
      .in("id", removeIds);

    if (deletePhotosError) {
      return deletePhotosError.message;
    }

    await removeDiaryMediaObjects(
      photosToRemove.map((photo) => photo.storage_path),
      supabase,
    );
  }

  if (newPhotos.length > 0) {
    const { error: insertPhotosError } = await supabase
      .from("entry_photos")
      .insert(buildEntryPhotoInsertRows(entryId, newPhotos));

    if (insertPhotosError) {
      return insertPhotosError.message;
    }
  }

  return null;
}

export async function fetchEntryPhotoStoragePaths(
  supabase: ServerSupabaseClient,
  entryId: string,
): Promise<string[]> {
  const photosTable = supabase.from("entry_photos") as unknown as {
    select?: (cols: string) => {
      eq: (
        col: string,
        val: string,
      ) => Promise<{ data: Array<{ storage_path: string }> | null }>;
    };
  };

  if (typeof photosTable?.select !== "function") {
    return [];
  }

  const { data: photoRows } = await photosTable
    .select("storage_path")
    .eq("entry_id", entryId);
  return (photoRows ?? []).map((row) => row.storage_path);
}
