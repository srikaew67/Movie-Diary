"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { removeDiaryMediaObjects } from "@/lib/storage";
import { entryFormSchema } from "@/lib/validation/entry";

import {
  applyEntryPhotoChanges,
  buildEntryPhotoInsertRows,
  entryUpdateSchema,
  fetchEntryPhotoStoragePaths,
  normalizeOptionalText,
  requireAuthenticatedUser,
  resolveMovieIdForEntry,
  revalidateEntryPaths,
  rollbackCreatedEntry,
  upsertRatingSchema,
  uuidSchema,
  validateUpdateEntryPhotos,
  type CreateEntryActionInput,
  type EntryActionResult,
  type UpdateEntryActionInput,
  type UpsertMyRatingInput,
} from "./_lib/action-helpers";

export type {
  CreateEntryActionInput,
  EntryActionResult,
  UpdateEntryActionInput,
  UpsertMyRatingInput,
};

/**
 * Creates a diary entry from a TMDB selection, manual movie input, or existing `movie_id`,
 * optionally saving the authenticated user's initial rating.
 */
export async function createEntryAction(
  input: CreateEntryActionInput,
): Promise<EntryActionResult> {
  const auth = await requireAuthenticatedUser(
    "You must be signed in to log a movie.",
  );
  if (auth.error || !auth.supabase) {
    return { error: auth.error };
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
    auth.supabase,
  );
  if (movieError || !movieId) {
    return { error: movieError ?? "Could not resolve movie." };
  }

  const nowIso = new Date().toISOString();
  const { data: insertedEntry, error: insertError } = await auth.supabase
    .from("entries")
    .insert({
      movie_id: movieId,
      watched_on: parsedEntry.data.watched_on,
      watched_where: normalizeOptionalText(parsedEntry.data.watched_where),
      occasion: normalizeOptionalText(parsedEntry.data.occasion),
      shared_note: normalizeOptionalText(parsedEntry.data.shared_note),
      blind_rating: parsedEntry.data.blind_rating,
      created_by: auth.userId,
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
    const { error: ratingError } = await auth.supabase.from("ratings").insert({
      entry_id: insertedEntry.id,
      user_id: auth.userId,
      score: parsedEntry.data.score,
      note: normalizedRatingNote,
      updated_at: nowIso,
    });

    if (ratingError) {
      await rollbackCreatedEntry(auth.supabase, insertedEntry.id);
      return {
        error: `Failed to save your rating: ${ratingError.message}`,
      };
    }
  }

  if (parsedEntry.data.photos.length > 0) {
    const { error: photoError } = await auth.supabase
      .from("entry_photos")
      .insert(
        buildEntryPhotoInsertRows(insertedEntry.id, parsedEntry.data.photos),
      );

    if (photoError) {
      await rollbackCreatedEntry(auth.supabase, insertedEntry.id);
      return {
        error: `Failed to attach photos: ${photoError.message}`,
      };
    }
  }

  if (parsedEntry.data.watchlist_id) {
    const { error: watchlistError } = await auth.supabase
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

  const auth = await requireAuthenticatedUser(
    "You must be signed in to update an entry.",
  );
  if (auth.error || !auth.supabase) {
    return { error: auth.error };
  }

  const { photosToRemove, error: photoValidationError } =
    await validateUpdateEntryPhotos(
      auth.supabase,
      parsedId.data,
      parsedFields.data.removed_photo_ids,
      parsedFields.data.photos,
    );
  if (photoValidationError) {
    return { error: photoValidationError };
  }

  const { data: updated, error: updateError } = await auth.supabase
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

  const photoChangeError = await applyEntryPhotoChanges(
    auth.supabase,
    parsedId.data,
    photosToRemove,
    parsedFields.data.photos,
  );
  if (photoChangeError) {
    return { error: photoChangeError };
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

  const auth = await requireAuthenticatedUser(
    "You must be signed in to delete an entry.",
  );
  if (auth.error || !auth.supabase) {
    return { error: auth.error };
  }

  // Look up attached photo paths before the cascade delete removes entry_photos rows.
  const storagePathsToRemove = await fetchEntryPhotoStoragePaths(
    auth.supabase,
    parsedId.data,
  );

  const { error: deleteError } = await auth.supabase
    .from("entries")
    .delete()
    .eq("id", parsedId.data);

  if (deleteError) {
    return { error: deleteError.message };
  }

  await removeDiaryMediaObjects(storagePathsToRemove, auth.supabase);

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

  const auth = await requireAuthenticatedUser(
    "You must be signed in to save a rating.",
  );
  if (auth.error || !auth.supabase) {
    return { error: auth.error };
  }

  const { error: upsertError } = await auth.supabase.from("ratings").upsert(
    {
      entry_id: parsed.data.entryId,
      user_id: auth.userId,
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
