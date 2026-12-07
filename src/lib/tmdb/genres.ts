import type { ExploreMediaType, RawTmdbMovie, TmdbMediaType } from "./types";

/**
 * Standard TMDB movie genre ID to name mapping.
 * Used to normalize `/search/movie` responses which return `genre_ids`.
 */
export const TMDB_MOVIE_GENRE_MAP: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Science Fiction",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
};

/**
 * Standard TMDB TV genre ID to name mapping.
 * Used to normalize `/search/tv` and `/discover/tv` responses which return `genre_ids`.
 */
export const TMDB_TV_GENRE_MAP: Record<number, string> = {
  10759: "Action & Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  10762: "Kids",
  9648: "Mystery",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
  37: "Western",
};

/**
 * Returns the list of TMDB genre filter options for the requested `mediaType`.
 */
export function getTmdbGenres(
  _locale: string = "en",
  mediaType: ExploreMediaType = "movie",
): Array<{ id: number; name: string }> {
  void _locale;
  const movieMap = TMDB_MOVIE_GENRE_MAP;
  const tvMap = TMDB_TV_GENRE_MAP;

  if (mediaType === "tv") {
    return Object.entries(tvMap).map(([id, name]) => ({
      id: Number(id),
      name,
    }));
  }

  if (mediaType === "all") {
    const combined = new Map<number, string>();
    for (const [id, name] of Object.entries(movieMap)) {
      combined.set(Number(id), name);
    }
    for (const [id, name] of Object.entries(tvMap)) {
      if (!combined.has(Number(id))) {
        combined.set(Number(id), name);
      }
    }
    return Array.from(combined.entries()).map(([id, name]) => ({ id, name }));
  }

  return Object.entries(movieMap).map(([id, name]) => ({
    id: Number(id),
    name,
  }));
}

/**
 * Normalizes either detailed `genres` objects or compact `genre_ids` arrays into display names.
 */
export function normalizeTmdbGenres(
  raw: RawTmdbMovie,
  mediaType: TmdbMediaType = "movie",
): string[] {
  if (Array.isArray(raw.genres)) {
    return raw.genres
      .map((genre) => genre.name?.trim() ?? "")
      .filter((name) => name.length > 0);
  }
  if (Array.isArray(raw.genre_ids)) {
    const primaryMap =
      mediaType === "tv" ? TMDB_TV_GENRE_MAP : TMDB_MOVIE_GENRE_MAP;

    return raw.genre_ids
      .map((id) => primaryMap[id] ?? TMDB_MOVIE_GENRE_MAP[id])
      .filter((name): name is string => Boolean(name));
  }
  return [];
}
