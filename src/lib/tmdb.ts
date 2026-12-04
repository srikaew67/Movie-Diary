const TMDB_API_BASE_URL = "https://api.themoviedb.org/3";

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
 * Normalized movie metadata returned by server-side TMDB helpers.
 */
export interface TmdbMovieResult {
  tmdbId: number;
  title: string;
  originalTitle: string | null;
  year: number | null;
  genres: string[];
  runtimeMin: number | null;
  overview: string | null;
  posterPath: string | null;
}

/**
 * Builds a full TMDB poster URL from a cached `poster_path`, or returns `null` when unavailable.
 */
export function getTmdbPosterUrl(
  posterPath: string | null | undefined,
  size: "w342" | "w500" = "w500",
): string | null {
  if (!posterPath) {
    return null;
  }
  const trimmed = posterPath.trim();
  if (!trimmed) {
    return null;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `https://image.tmdb.org/t/p/${size}${normalizedPath}`;
}

/**
 * Error thrown when TMDB cannot be reached, returns a non-OK status (e.g. 429/5xx),
 * or `TMDB_API_KEY` is missing on the server.
 */
export class TmdbUnavailableError extends Error {
  readonly status?: number;

  constructor(
    message: string,
    options?: { status?: number; cause?: unknown },
  ) {
    super(message, { cause: options?.cause });
    this.name = "TmdbUnavailableError";
    this.status = options?.status;
  }
}

interface RawTmdbGenre {
  id: number;
  name?: string;
}

interface RawTmdbMovie {
  id: number;
  title?: string | null;
  original_title?: string | null;
  release_date?: string | null;
  genre_ids?: number[] | null;
  genres?: RawTmdbGenre[] | null;
  runtime?: number | null;
  overview?: string | null;
  poster_path?: string | null;
}

interface RawTmdbSearchResponse {
  results?: RawTmdbMovie[];
}

function getTmdbApiKey(): string {
  const apiKey = process.env.TMDB_API_KEY?.trim();
  if (!apiKey) {
    throw new TmdbUnavailableError("TMDB API key is not configured");
  }
  return apiKey;
}

function extractYear(releaseDate?: string | null): number | null {
  if (!releaseDate) return null;
  const match = /^(\d{4})/.exec(releaseDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  return Number.isInteger(year) ? year : null;
}

function normalizeOptionalText(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizePosterPath(posterPath?: string | null): string | null {
  const trimmed = normalizeOptionalText(posterPath);
  if (!trimmed) return null;
  if (trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `/${trimmed}`;
}

function normalizeGenres(raw: RawTmdbMovie): string[] {
  if (Array.isArray(raw.genres)) {
    return raw.genres
      .map((genre) => genre.name?.trim() ?? "")
      .filter((name) => name.length > 0);
  }
  if (Array.isArray(raw.genre_ids)) {
    return raw.genre_ids
      .map((id) => TMDB_MOVIE_GENRE_MAP[id])
      .filter((name): name is string => Boolean(name));
  }
  return [];
}

function normalizeTmdbMovie(raw: RawTmdbMovie): TmdbMovieResult {
  const title =
    normalizeOptionalText(raw.title) ??
    normalizeOptionalText(raw.original_title) ??
    "Untitled";
  const runtimeMin =
    typeof raw.runtime === "number" &&
    Number.isFinite(raw.runtime) &&
    raw.runtime > 0
      ? Math.round(raw.runtime)
      : null;

  return {
    tmdbId: raw.id,
    title,
    originalTitle: normalizeOptionalText(raw.original_title),
    year: extractYear(raw.release_date),
    genres: normalizeGenres(raw),
    runtimeMin,
    overview: normalizeOptionalText(raw.overview),
    posterPath: normalizePosterPath(raw.poster_path),
  };
}

async function fetchTmdbJson<T>(
  path: string,
  params: Record<string, string> = {},
): Promise<T> {
  const apiKey = getTmdbApiKey();
  const url = new URL(`${TMDB_API_BASE_URL}${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  url.searchParams.set("api_key", apiKey);

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    throw new TmdbUnavailableError("Failed to reach TMDB service", {
      cause: error,
    });
  }

  if (!response.ok) {
    throw new TmdbUnavailableError(
      `TMDB request failed with status ${response.status}`,
      { status: response.status },
    );
  }

  try {
    return (await response.json()) as T;
  } catch (error) {
    throw new TmdbUnavailableError("Invalid JSON response from TMDB", {
      cause: error,
    });
  }
}

/**
 * Searches TMDB movies server-side and returns normalized results.
 * Throws `TmdbUnavailableError` if the API key is missing, network fails, or TMDB responds non-2xx.
 */
export async function searchTmdbMovies(
  query: string,
): Promise<TmdbMovieResult[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const data = await fetchTmdbJson<RawTmdbSearchResponse>("/search/movie", {
    query: trimmed,
    include_adult: "false",
    language: "en-US",
    page: "1",
  });

  const results = Array.isArray(data.results) ? data.results : [];
  return results
    .filter((item) => typeof item?.id === "number")
    .map(normalizeTmdbMovie);
}

/**
 * Fetches full TMDB movie details (including runtime and full genre names) by TMDB ID.
 * Throws `TmdbUnavailableError` when TMDB is unavailable.
 */
export async function getTmdbMovieDetails(
  tmdbId: number,
): Promise<TmdbMovieResult> {
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    throw new Error("Invalid TMDB movie ID");
  }

  const data = await fetchTmdbJson<RawTmdbMovie>(`/movie/${tmdbId}`, {
    language: "en-US",
  });

  return normalizeTmdbMovie(data);
}
