import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  ExploreMovieResult,
  TmdbExploreResult,
  TmdbMediaType,
} from "@/lib/tmdb/types";
import type { Database } from "@/types/database";

export async function attachExploreStatuses(
  supabase: SupabaseClient<Database>,
  movies: TmdbExploreResult[],
): Promise<ExploreMovieResult[]> {
  if (movies.length === 0) return movies;

  const idsByType = new Map<TmdbMediaType, Set<number>>();
  for (const movie of movies) {
    const type = movie.mediaType ?? "movie";
    const ids = idsByType.get(type) ?? new Set<number>();
    ids.add(movie.tmdbId);
    idsByType.set(type, ids);
  }
  const mediaFilter = Array.from(
    idsByType,
    ([type, ids]) =>
      `and(media_type.eq.${type},tmdb_id.in.(${[...ids].join(",")}))`,
  ).join(",");

  const { data, error } = await supabase
    .from("movies")
    .select("tmdb_id, media_type, entries(id), watchlist(id)")
    .or(mediaFilter)
    .is("watchlist.watched_entry_id", null)
    .limit(1, { referencedTable: "entries" })
    .limit(1, { referencedTable: "watchlist" });

  if (error || !data) return movies;

  const statusByMedia = new Map(
    data.map((movie) => [
      `${movie.media_type}:${movie.tmdb_id}`,
      {
        isWatched: movie.entries.length > 0,
        isInWatchlist: movie.watchlist.length > 0,
      },
    ]),
  );

  return movies.map((movie) => ({
    ...movie,
    ...(statusByMedia.get(`${movie.mediaType ?? "movie"}:${movie.tmdbId}`) ?? {
      isWatched: false,
      isInWatchlist: false,
    }),
  }));
}
