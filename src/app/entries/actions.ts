"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { upsertCachedMovie } from "@/lib/movies";
import { createClient } from "@/lib/supabase/server";
import { getTmdbMovieDetails, type TmdbMovieResult } from "@/lib/tmdb";
import {
  entryFormSchema,
  manualMovieSchema,
  ratingScoreSchema,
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
}

export interface UpdateEntryActionInput {
  entryId: string;
  watched_on: string;
  watched_where?: string | null;
  occasion?: string | null;
  shared_note?: string | null;
  blind_rating?: boolean;
}

export interface UpsertMyRatingInput {
  entryId: string;
  score: number;
  note?: string | null;
}

const uuidSchema = z.string().uuid("Invalid entry identifier");

const tmdbMovieInputSchema = z.object({
  tmdbId: z.number().int().positive(),
  title: z.string().trim().min(1, "Movie title is required").max(300),
  originalTitle: z.string().trim().max(300).nullable(),
  year: z.number().int().min(1888).max(2100).nullable(),
  genres: z.array(z.string().trim().min(1)).default([]),
  runtimeMin: z.number().int().min(1).max(2000).nullable(),
  overview: z.string().trim().max(4000).nullable(),
  posterPath: z.string().trim().max(500).nullable(),
});

const entryUpdateSchema = entryFormSchema.pick({
  watched_on: true,
  watched_where: true,
  occasion: true,
  shared_note: true,
  blind_rating: true,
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
      movieToCache.runtimeMin === null &&
      process.env.TMDB_API_KEY?.trim()
    ) {
      try {
        movieToCache = await getTmdbMovieDetails(movieToCache.tmdbId);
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
      return {
        error: `Entry saved, but failed to save your rating: ${ratingError.message}`,
        entryId: insertedEntry.id,
      };
    }
  }

  if (parsedEntry.data.watchlist_id) {
    await supabase
      .from("watchlist")
      .update({ watched_entry_id: insertedEntry.id })
      .eq("id", parsedEntry.data.watchlist_id);
    revalidatePath("/watchlist");
  }

  revalidatePath("/");
  revalidatePath(`/entries/${insertedEntry.id}`);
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

  revalidatePath("/");
  revalidatePath(`/entries/${parsedId.data}`);
  revalidatePath(`/entries/${parsedId.data}/edit`);
  redirect(`/entries/${parsedId.data}`);
}

/**
 * Deletes a diary entry (cascading ratings and photos) and returns to the timeline.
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

  const { error: deleteError } = await supabase
    .from("entries")
    .delete()
    .eq("id", parsedId.data);

  if (deleteError) {
    return { error: deleteError.message };
  }

  revalidatePath("/");
  revalidatePath(`/entries/${parsedId.data}`);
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
