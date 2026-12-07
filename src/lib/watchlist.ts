import type { SupabaseClient } from "@supabase/supabase-js";

import { upsertCachedMovie } from "@/lib/movies";
import { getSignedMediaUrls, isTestRuntime } from "@/lib/storage";
import { getRequestSupabaseClient } from "@/lib/supabase/request-context";
import type { TmdbMovieResult } from "@/lib/tmdb";
import type { ManualMovieInput } from "@/lib/validation/entry";
import type { Database, Movie } from "@/types/database";

export interface WatchlistProfile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  avatarSignedUrl?: string | null;
  accent_color: string | null;
}

export interface WatchlistEntryView {
  id: string;
  movie_id: string;
  added_by: string;
  note: string | null;
  watched_entry_id: string | null;
  created_at: string;
  movie: Movie;
  addedByProfile: WatchlistProfile | null;
}

export type WatchlistItemView = WatchlistEntryView;

interface RawWatchlistRecord {
  id: string;
  movie_id: string;
  added_by: string;
  note: string | null;
  watched_entry_id: string | null;
  created_at: string;
  movie?: Movie | Movie[] | null;
  movies?: Movie | Movie[] | null;
  addedByProfile?: WatchlistProfile | WatchlistProfile[] | null;
  profile?: WatchlistProfile | WatchlistProfile[] | null;
  profiles?: WatchlistProfile | WatchlistProfile[] | null;
}

export interface AddToWatchlistInput {
  movie: TmdbMovieResult | ManualMovieInput;
  addedBy: string;
  note?: string | null;
}

export interface AddToWatchlistResult {
  id: string;
  movieId: string;
  alreadyExists: boolean;
}

const WATCHLIST_SELECT = `
  id,
  movie_id,
  added_by,
  note,
  watched_entry_id,
  created_at,
  movie:movies (
    id,
    tmdb_id,
    media_type,
    title,
    original_title,
    year,
    runtime_min,
    genres,
    overview,
    poster_path,
    poster_storage_path,
    imdb_id,
    tmdb_rating,
    created_at
  ),
  profile:profiles (
    id,
    display_name,
    avatar_url,
    accent_color
  )
`;

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function projectWatchlistRow(row: RawWatchlistRecord): WatchlistEntryView {
  const movie = unwrapSingle(row.movie) ?? unwrapSingle(row.movies);
  if (!movie) {
    throw new Error(`Watchlist item ${row.id} is missing joined movie metadata`);
  }

  const addedByProfile =
    unwrapSingle(row.addedByProfile) ??
    unwrapSingle(row.profile) ??
    unwrapSingle(row.profiles);

  return {
    id: row.id,
    movie_id: row.movie_id,
    added_by: row.added_by,
    note: row.note,
    watched_entry_id: row.watched_entry_id,
    created_at: row.created_at,
    movie,
    addedByProfile,
  };
}

/**
 * Fetches active unwatched watchlist items (`watched_entry_id IS NULL`) joined with
 * movie metadata and the adder's profile, ordered newest first.
 */
export async function getActiveWatchlist(
  client?: SupabaseClient<Database>,
): Promise<WatchlistEntryView[]> {
  const supabase = client ?? (await getRequestSupabaseClient());

  const { data, error } = await supabase
    .from("watchlist")
    .select(WATCHLIST_SELECT)
    .is("watched_entry_id", null)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch watchlist: ${error.message}`);
  }

  const rows = (data ?? []) as unknown as RawWatchlistRecord[];
  const items = rows.map(projectWatchlistRow);
  const avatarPaths = items
    .map((item) => item.addedByProfile?.avatar_url)
    .filter((path): path is string => Boolean(path));

  if (avatarPaths.length === 0) {
    return items;
  }

  const signedAvatars = await getSignedMediaUrls(avatarPaths, supabase, {
    useServerCache: client === undefined && !isTestRuntime(),
  });
  return items.map((item) =>
    item.addedByProfile
      ? {
          ...item,
          addedByProfile: {
            ...item.addedByProfile,
            avatarSignedUrl: item.addedByProfile.avatar_url
              ? (signedAvatars[item.addedByProfile.avatar_url] ?? null)
              : null,
          },
        }
      : item,
  );
}

/**
 * Caches a TMDB or manual movie and adds an active watchlist row unless an unwatched
 * watchlist entry for that `movie_id` already exists.
 */
export async function addToWatchlist(
  input: AddToWatchlistInput,
  client?: SupabaseClient<Database>,
): Promise<AddToWatchlistResult> {
  const supabase = client ?? (await getRequestSupabaseClient());
  const movieId = await upsertCachedMovie(input.movie, supabase);

  const { data: existing, error: existingError } = await supabase
    .from("watchlist")
    .select("id")
    .eq("movie_id", movieId)
    .is("watched_entry_id", null)
    .maybeSingle();

  if (existingError) {
    throw new Error(
      `Failed to check existing watchlist item: ${existingError.message}`,
    );
  }

  if (existing?.id) {
    return {
      id: existing.id,
      movieId,
      alreadyExists: true,
    };
  }

  const normalizedNote = input.note?.trim() ? input.note.trim() : null;
  const { data: inserted, error: insertError } = await supabase
    .from("watchlist")
    .insert({
      movie_id: movieId,
      added_by: input.addedBy,
      note: normalizedNote,
    })
    .select("id")
    .single();

  if (insertError || !inserted?.id) {
    throw new Error(
      `Failed to add movie to watchlist: ${insertError?.message ?? "Missing inserted id"}`,
    );
  }

  return {
    id: inserted.id,
    movieId,
    alreadyExists: false,
  };
}

/**
 * Deletes a watchlist row by ID.
 */
export async function removeFromWatchlist(
  watchlistId: string,
  client?: SupabaseClient<Database>,
): Promise<void> {
  const supabase = client ?? (await getRequestSupabaseClient());
  const { error } = await supabase
    .from("watchlist")
    .delete()
    .eq("id", watchlistId);

  if (error) {
    throw new Error(`Failed to remove watchlist item: ${error.message}`);
  }
}
