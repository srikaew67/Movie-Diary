"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getServerLocale } from "@/lib/i18n-server";
import { createClient } from "@/lib/supabase/server";
import { getTmdbMovieDetails, type TmdbMovieResult } from "@/lib/tmdb";
import {
  manualMovieSchema,
  tmdbMovieInputSchema,
  type ManualMovieInput,
} from "@/lib/validation/entry";
import { addToWatchlist, removeFromWatchlist } from "@/lib/watchlist";

export type WatchlistActionResult = {
  error: string | null;
  watchlistId?: string;
  alreadyExists?: boolean;
};

export interface AddToWatchlistActionInput {
  tmdbMovie?: TmdbMovieResult | null;
  manualMovie?: ManualMovieInput | null;
  note?: string | null;
}

const uuidSchema = z.string().uuid("Invalid watchlist item identifier.");

const addToWatchlistMetaSchema = z.object({
  note: z
    .string()
    .trim()
    .max(1000, "Watchlist note must be 1,000 characters or fewer.")
    .nullable()
    .optional(),
});

/**
 * Validates TMDB or manual movie input, prevents duplicate active watchlist entries
 * for the same movie, inserts a new watchlist row, and revalidates `/watchlist`.
 */
export async function addToWatchlistAction(
  input: AddToWatchlistActionInput,
): Promise<WatchlistActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in to update the watchlist." };
  }

  const parsedMeta = addToWatchlistMetaSchema.safeParse({
    note: input.note ?? null,
  });

  if (!parsedMeta.success) {
    return {
      error:
        parsedMeta.error.issues[0]?.message ?? "Invalid watchlist note.",
    };
  }

  let movieToAdd: TmdbMovieResult | ManualMovieInput | null = null;

  if (input.tmdbMovie) {
    const parsedTmdb = tmdbMovieInputSchema.safeParse(input.tmdbMovie);
    if (!parsedTmdb.success) {
      return {
        error:
          parsedTmdb.error.issues[0]?.message ?? "Invalid TMDB movie data.",
      };
    }

    let tmdbMovie: TmdbMovieResult = parsedTmdb.data;
    if (
      (tmdbMovie.runtimeMin === null ||
        !tmdbMovie.overview ||
        !tmdbMovie.imdbId ||
        tmdbMovie.tmdbRating == null) &&
      process.env.TMDB_API_KEY?.trim()
    ) {
      try {
        const locale = await getServerLocale();
        tmdbMovie = await getTmdbMovieDetails(
          tmdbMovie.tmdbId,
          locale,
          tmdbMovie.mediaType ?? "movie",
        );
      } catch {
        // Fall back gracefully to the search payload if TMDB details fail.
      }
    }
    movieToAdd = tmdbMovie;
  } else if (input.manualMovie) {
    const parsedManual = manualMovieSchema.safeParse(input.manualMovie);
    if (!parsedManual.success) {
      return {
        error:
          parsedManual.error.issues[0]?.message ??
          "Please enter a valid movie title.",
      };
    }
    movieToAdd = parsedManual.data;
  }

  if (!movieToAdd) {
    return {
      error: "Please select a movie from search or enter movie details manually.",
    };
  }

  try {
    const result = await addToWatchlist(
      {
        movie: movieToAdd,
        addedBy: user.id,
        note: parsedMeta.data.note ?? null,
      },
      supabase,
    );

    if (result.alreadyExists) {
      return {
        error: "This movie is already on your watchlist.",
        watchlistId: result.id,
        alreadyExists: true,
      };
    }

    revalidatePath("/watchlist");
    return {
      error: null,
      watchlistId: result.id,
      alreadyExists: false,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Failed to add movie to watchlist.",
    };
  }
}

/**
 * Removes a watchlist entry by ID and revalidates `/watchlist`.
 */
export async function removeFromWatchlistAction(
  watchlistId: string,
): Promise<WatchlistActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in to update the watchlist." };
  }

  const parsedId = uuidSchema.safeParse(watchlistId);
  if (!parsedId.success) {
    return { error: "Invalid watchlist item identifier." };
  }

  try {
    await removeFromWatchlist(parsedId.data, supabase);
    revalidatePath("/watchlist");
    return { error: null };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Failed to remove item from watchlist.",
    };
  }
}
