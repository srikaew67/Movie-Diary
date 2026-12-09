export type TmdbMediaType = "movie" | "tv";
export type ExploreMediaType = "all" | "movie" | "tv";

/**
 * Normalized movie or TV series metadata returned by server-side TMDB helpers.
 */
export interface TmdbMovieResult {
  tmdbId: number;
  mediaType?: TmdbMediaType;
  title: string;
  originalTitle: string | null;
  year: number | null;
  genres: string[];
  runtimeMin: number | null;
  overview: string | null;
  posterPath: string | null;
  imdbId?: string | null;
  tmdbRating?: number | null;
}

/**
 * Error thrown when TMDB cannot be reached, returns a non-OK status (e.g. 429/5xx),
 * or `TMDB_API_KEY` is missing on the server.
 */
export class TmdbUnavailableError extends Error {
  readonly status?: number;

  constructor(message: string, options?: { status?: number; cause?: unknown }) {
    super(message, { cause: options?.cause });
    this.name = "TmdbUnavailableError";
    this.status = options?.status;
  }
}

export type ExploreCategory =
  "trending" | "now_playing" | "top_rated" | "upcoming";

export type ExploreSort =
  "popularity.desc" | "vote_average.desc" | "primary_release_date.desc";

export interface TmdbExploreResult extends TmdbMovieResult {
  releaseDate?: string;
}

export interface TmdbExploreResponse {
  results: TmdbExploreResult[];
  page: number;
  totalPages: number;
}

export interface ExploreMovieResult extends TmdbExploreResult {
  isWatched?: boolean;
  isInWatchlist?: boolean;
}

export interface ExploreResponse extends TmdbExploreResponse {
  results: ExploreMovieResult[];
}

export interface ExploreTmdbMoviesOptions {
  category?: ExploreCategory;
  mediaType?: ExploreMediaType;
  genreId?: number | null;
  sort?: ExploreSort | null;
  query?: string | null;
  page?: number;
  locale?: string;
}

export interface RawTmdbGenre {
  id: number;
  name?: string;
}

export interface RawTmdbMovie {
  id: number;
  media_type?: string | null;
  title?: string | null;
  name?: string | null;
  original_title?: string | null;
  original_name?: string | null;
  release_date?: string | null;
  first_air_date?: string | null;
  genre_ids?: number[] | null;
  genres?: RawTmdbGenre[] | null;
  runtime?: number | null;
  episode_run_time?: number[] | null;
  overview?: string | null;
  poster_path?: string | null;
  imdb_id?: string | null;
  external_ids?: { imdb_id?: string | null } | null;
  vote_average?: number | null;
  vote_count?: number | null;
}

export interface RawTmdbSearchResponse {
  page?: number;
  total_pages?: number;
  results?: RawTmdbMovie[];
}
