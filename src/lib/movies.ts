import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import type { TmdbMovieResult } from "@/lib/tmdb";
import {
  manualMovieSchema,
  type ManualMovieInput,
} from "@/lib/validation/entry";
import type { Database, TablesInsert } from "@/types/database";

function isTmdbMovieResult(
  movie: TmdbMovieResult | ManualMovieInput,
): movie is TmdbMovieResult {
  return "tmdbId" in movie && typeof movie.tmdbId === "number";
}

/**
 * Caches a TMDB movie or inserts a manual movie into `public.movies`, returning its `id`.
 * When `tmdbId` is present and already cached, reuses the existing `movie_id` so rewatches
 * share the same movie row.
 */
export async function upsertCachedMovie(
  movie: TmdbMovieResult | ManualMovieInput,
  client?: SupabaseClient<Database>,
): Promise<string> {
  const supabase = client ?? (await createClient());

  if (isTmdbMovieResult(movie)) {
    const mediaType = movie.mediaType ?? "movie";
    const { data: existing, error: selectError } = await supabase
      .from("movies")
      .select("id")
      .eq("tmdb_id", movie.tmdbId)
      .eq("media_type", mediaType)
      .maybeSingle();

    if (selectError) {
      throw new Error(`Failed to look up cached movie: ${selectError.message}`);
    }

    if (existing?.id) {
      return existing.id;
    }

    const payload: TablesInsert<"movies"> = {
      tmdb_id: movie.tmdbId,
      media_type: mediaType,
      title: movie.title.trim(),
      original_title: movie.originalTitle?.trim() || null,
      year: movie.year ?? null,
      runtime_min: movie.runtimeMin ?? null,
      genres: movie.genres.length > 0 ? movie.genres : null,
      overview: movie.overview?.trim() || null,
      poster_path: movie.posterPath?.trim() || null,
      ...(movie.imdbId ? { imdb_id: movie.imdbId } : {}),
      ...(typeof movie.tmdbRating === "number"
        ? { tmdb_rating: movie.tmdbRating }
        : {}),
    };

    const { data: inserted, error: upsertError } = await supabase
      .from("movies")
      .upsert(payload, { onConflict: "media_type,tmdb_id" })
      .select("id")
      .single();

    if (upsertError || !inserted?.id) {
      throw new Error(
        `Failed to cache TMDB movie: ${upsertError?.message ?? "Missing inserted id"}`,
      );
    }

    return inserted.id;
  }

  const parsed = manualMovieSchema.parse(movie);
  const manualPayload: TablesInsert<"movies"> = {
    tmdb_id: null,
    ...(parsed.mediaType ? { media_type: parsed.mediaType } : {}),
    title: parsed.title,
    original_title: null,
    year: parsed.year ?? null,
    runtime_min: parsed.runtimeMin ?? null,
    genres: parsed.genres && parsed.genres.length > 0 ? parsed.genres : null,
    overview: parsed.overview?.trim() || null,
    poster_path: null,
    poster_storage_path: parsed.posterStoragePath ?? null,
  };

  const { data: inserted, error: insertError } = await supabase
    .from("movies")
    .insert(manualPayload)
    .select("id")
    .single();

  if (insertError || !inserted?.id) {
    throw new Error(
      `Failed to save manual movie: ${insertError?.message ?? "Missing inserted id"}`,
    );
  }

  return inserted.id;
}
