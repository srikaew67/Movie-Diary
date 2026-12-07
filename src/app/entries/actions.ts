"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getServerLocale } from "@/lib/i18n-server";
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

const uuidSchema = z.string().uuid("Invalid entry identifier");

const entryUpdateSchema = entryFormSchema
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

const upsertRatingSchema = z.object({
  entryId: uuidSchema,
  score: ratingScoreSchema,
  note: z.string().trim().max(2000).nullable().optional(),
});

function normalizeOptionalText(value?: string | null): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function revalidateEntryPaths(entryId: string): void {
  revalidatePath("/");
  revalidatePath(`/entries/${entryId}`);
  revalidatePath("/stats");
  revalidatePath("/recap", "layout");
}

async function rollbackCreatedEntry(
  supabase: Awaited<ReturnType<typeof createClient>>,
  entryId: string,
): Promise<void> {
  try {
    await supabase.from("entries").delete().eq("id", entryId);
  } catch {
    // Best-effort cleanup so retrying entry creation stays idempotent.
  }
}

async function resolveMovieIdForEntry(
  input: CreateEntryActionInput,
  parsedMovieId: string | undefined,
  supabase: Awaited<ReturnType<typeof createClient>>,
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

    let movieToCache: TmdbMovieResult = parsedTmdb.data;
    if (
      (movieToCache.runtimeMin === null ||
        !movieToCache.overview ||
        !movieToCache.imdbId ||
        movieToCache.tmdbRating == null) &&
      process.env.TMDB_API_KEY?.trim()
    ) {
      try {
        const locale = await getServerLocale();
        movieToCache = await getTmdbMovieDetails(
          movieToCache.tmdbId,
          locale,
          movieToCache.mediaType ?? "movie",
        );
      } catch {
        // Fall back gracefully to the search payload if TMDB details fail.
      }
    }

    try {
      const movieId = await upsertCachedMovie(movieToCache, supabase);
      return { movieId, error: null };
    } catch (error) {
      return {
        movieId: null,
        error:
          error instanceof Error
            ? error.message
            : "Failed to save TMDB movie.",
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

/**
 * Creates a diary entry from a TMDB selection, manual movie input, or existing `movie_id`,
 * optionally saving the authenticated user's initial rating.
 */
export async function createEntryAction(
  input: CreateEntryActionInput,
): Promise<EntryActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in to log a movie." };
  }

  const parsedEntry = entryFormSchema.safeParse({
    movie_id: input.movie_id,
    watchlist_id: input.watchlist_id ?? null,
    watched_on: input.watched_on,
    watched_where: input.watched_where ?? null,
    occasion: input.occasion ?? null,
    shared_note: input.shared_note ?? null,
    blind_rating: input.blind_rating ?? false,
    score: input.score ?? null,
    rating_note: input.rating_note ?? null,
    photos: input.photos ?? [],
  });

  if (!parsedEntry.success) {
    return {
      error:
        parsedEntry.error.issues[0]?.message ??
        "Please check the entry form fields.",
    };
  }

  const normalizedRatingNote = normalizeOptionalText(
    parsedEntry.data.rating_note,
  );
  if (
    (parsedEntry.data.score === null || parsedEntry.data.score === undefined) &&
    normalizedRatingNote !== null
  ) {
    return {
      error: "Please pick a rating score before saving a rating note.",
    };
  }

  const { movieId, error: movieError } = await resolveMovieIdForEntry(
    input,
    parsedEntry.data.movie_id,
    supabase,
  );

  if (movieError || !movieId) {
    return { error: movieError ?? "Could not resolve movie." };
  }

  const nowIso = new Date().toISOString();
  const { data: insertedEntry, error: insertError } = await supabase
    .from("entries")
    .insert({
      movie_id: movieId,
      watched_on: parsedEntry.data.watched_on,
      watched_where: normalizeOptionalText(parsedEntry.data.watched_where),
      occasion: normalizeOptionalText(parsedEntry.data.occasion),
      shared_note: normalizeOptionalText(parsedEntry.data.shared_note),
      blind_rating: parsedEntry.data.blind_rating,
      created_by: user.id,
      updated_at: nowIso,
    })
    .select("id")
    .single();

  if (insertError || !insertedEntry?.id) {
    return {
      error: insertError?.message ?? "Failed to create diary entry.",
    };
  }

  if (parsedEntry.data.score !== null && parsedEntry.data.score !== undefined) {
    const { error: ratingError } = await supabase.from("ratings").insert({
      entry_id: insertedEntry.id,
      user_id: user.id,
      score: parsedEntry.data.score,
      note: normalizedRatingNote,
      updated_at: nowIso,
    });

    if (ratingError) {
      await rollbackCreatedEntry(supabase, insertedEntry.id);
      return {
        error: `Failed to save your rating: ${ratingError.message}`,
      };
    }
  }

  if (parsedEntry.data.photos.length > 0) {
    const photoRows = parsedEntry.data.photos.map((photo) => ({
      entry_id: insertedEntry.id,
      storage_path: photo.storage_path,
      caption: normalizeOptionalText(photo.caption),
    }));

    const { error: photoError } = await supabase
      .from("entry_photos")
      .insert(photoRows);

    if (photoError) {
      await rollbackCreatedEntry(supabase, insertedEntry.id);
      return {
        error: `Failed to attach photos: ${photoError.message}`,
      };
    }
  }

  if (parsedEntry.data.watchlist_id) {
    const { error: watchlistError } = await supabase
      .from("watchlist")
      .update({ watched_entry_id: insertedEntry.id })
      .eq("id", parsedEntry.data.watchlist_id);

    if (watchlistError) {
      revalidateEntryPaths(insertedEntry.id);
      return {
        error: `Entry saved, but failed to link the watchlist item: ${watchlistError.message}`,
        entryId: insertedEntry.id,
      };
    }

    revalidatePath("/watchlist");
  }

  revalidateEntryPaths(insertedEntry.id);
  redirect(`/entries/${insertedEntry.id}`);
}

/**
 * Updates diary entry metadata (`watched_on`, `watched_where`, `occasion`, `shared_note`,
 * `blind_rating`) and sets `updated_at` explicitly.
 */
export async function updateEntryAction(
  input: UpdateEntryActionInput,
): Promise<EntryActionResult> {
  const parsedId = uuidSchema.safeParse(input.entryId);
  if (!parsedId.success) {
    return { error: "Invalid entry ID." };
  }

  const parsedFields = entryUpdateSchema.safeParse({
    watched_on: input.watched_on,
    watched_where: input.watched_where ?? null,
    occasion: input.occasion ?? null,
    shared_note: input.shared_note ?? null,
    blind_rating: input.blind_rating ?? false,
    photos: input.photos ?? [],
    removed_photo_ids: input.removed_photo_ids ?? [],
  });

  if (!parsedFields.success) {
    return {
      error:
        parsedFields.error.issues[0]?.message ??
        "Please check the entry fields.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in to update an entry." };
  }

  const removedIdSet = new Set(parsedFields.data.removed_photo_ids);
  const newPhotos = parsedFields.data.photos;
  let photosToRemove: Array<{ id: string; storage_path: string }> = [];

  if (removedIdSet.size > 0 || newPhotos.length > 0) {
    const { data: existingPhotos, error: existingPhotosError } = await supabase
      .from("entry_photos")
      .select("id, storage_path")
      .eq("entry_id", parsedId.data);

    if (existingPhotosError) {
      return { error: existingPhotosError.message };
    }

    const currentRows = existingPhotos ?? [];
    photosToRemove = currentRows.filter((photo) => removedIdSet.has(photo.id));
    const remainingCount = currentRows.length - photosToRemove.length;

    if (remainingCount + newPhotos.length > MAX_ENTRY_PHOTOS) {
      return {
        error: `You can attach up to ${MAX_ENTRY_PHOTOS} photos per entry.`,
      };
    }
  }

  const { data: updated, error: updateError } = await supabase
    .from("entries")
    .update({
      watched_on: parsedFields.data.watched_on,
      watched_where: normalizeOptionalText(parsedFields.data.watched_where),
      occasion: normalizeOptionalText(parsedFields.data.occasion),
      shared_note: normalizeOptionalText(parsedFields.data.shared_note),
      blind_rating: parsedFields.data.blind_rating,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsedId.data)
    .select("id")
    .maybeSingle();

  if (updateError) {
    return { error: updateError.message };
  }

  if (!updated) {
    return { error: "Diary entry not found." };
  }

  if (photosToRemove.length > 0) {
    const removeIds = photosToRemove.map((photo) => photo.id);
    const { error: deletePhotosError } = await supabase
      .from("entry_photos")
      .delete()
      .eq("entry_id", parsedId.data)
      .in("id", removeIds);

    if (deletePhotosError) {
      return { error: deletePhotosError.message };
    }

    await removeDiaryMediaObjects(
      photosToRemove.map((photo) => photo.storage_path),
      supabase,
    );
  }

  if (newPhotos.length > 0) {
    const { error: insertPhotosError } = await supabase
      .from("entry_photos")
      .insert(
        newPhotos.map((photo) => ({
          entry_id: parsedId.data,
          storage_path: photo.storage_path,
          caption: normalizeOptionalText(photo.caption),
        })),
      );

    if (insertPhotosError) {
      return { error: insertPhotosError.message };
    }
  }

  revalidateEntryPaths(parsedId.data);
  revalidatePath(`/entries/${parsedId.data}/edit`);
  redirect(`/entries/${parsedId.data}`);
}

/**
 * Deletes a diary entry (cascading ratings and photos), cleans up attached
 * private photo files from storage, and returns to the timeline.
 */
export async function deleteEntryAction(
  entryId: string,
): Promise<EntryActionResult> {
  const parsedId = uuidSchema.safeParse(entryId);
  if (!parsedId.success) {
    return { error: "Invalid entry ID." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in to delete an entry." };
  }

  // Look up attached photo paths before the cascade delete removes entry_photos rows.
  let storagePathsToRemove: string[] = [];
  const photosTable = supabase.from("entry_photos") as unknown as {
    select?: (cols: string) => {
      eq: (
        col: string,
        val: string,
      ) => Promise<{ data: Array<{ storage_path: string }> | null }>;
    };
  };
  if (typeof photosTable?.select === "function") {
    const { data: photoRows } = await photosTable
      .select("storage_path")
      .eq("entry_id", parsedId.data);
    storagePathsToRemove = (photoRows ?? []).map((row) => row.storage_path);
  }

  const { error: deleteError } = await supabase
    .from("entries")
    .delete()
    .eq("id", parsedId.data);

  if (deleteError) {
    return { error: deleteError.message };
  }

  await removeDiaryMediaObjects(storagePathsToRemove, supabase);

  revalidateEntryPaths(parsedId.data);
  redirect("/");
}

/**
 * Inserts or updates ONLY the authenticated user's own rating (`user_id = user.id`)
 * for an entry. Never modifies another user's rating.
 */
export async function upsertMyRatingAction(
  input: UpsertMyRatingInput,
): Promise<EntryActionResult> {
  const parsed = upsertRatingSchema.safeParse({
    entryId: input.entryId,
    score: input.score,
    note: input.note ?? null,
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Please provide a valid rating.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in to save a rating." };
  }

  const { error: upsertError } = await supabase.from("ratings").upsert(
    {
      entry_id: parsed.data.entryId,
      user_id: user.id,
      score: parsed.data.score,
      note: normalizeOptionalText(parsed.data.note),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "entry_id,user_id" },
  );

  if (upsertError) {
    return { error: upsertError.message };
  }

  revalidatePath("/");
  revalidatePath(`/entries/${parsed.data.entryId}`);

  return { error: null, entryId: parsed.data.entryId };
}
