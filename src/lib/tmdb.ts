import type { Locale } from "@/lib/i18n";

const TMDB_API_BASE_URL = "https://api.themoviedb.org/3";
const IMDB_ID_PATTERN = /^tt\d{5,}$/i;

/**
 * Validates and normalizes an IMDb title identifier (e.g. `tt1375666`).
 */
export function normalizeImdbId(raw?: string | null): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim().toLowerCase();
  return IMDB_ID_PATTERN.test(trimmed) ? trimmed : null;
}

/**
 * Builds the canonical IMDb title page URL for a validated `tt...` identifier.
 */
export function buildImdbUrl(imdbId?: string | null): string | null {
  const normalized = normalizeImdbId(imdbId);
  return normalized ? `https://www.imdb.com/title/${normalized}/` : null;
}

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

export const TMDB_MOVIE_GENRE_MAP_TH: Record<number, string> = {
  28: "แอ็กชัน",
  12: "ผจญภัย",
  16: "แอนิเมชัน",
  35: "ตลก",
  80: "อาชญากรรม",
  99: "สารคดี",
  18: "ดราม่า",
  10751: "ครอบครัว",
  14: "แฟนตาซี",
  36: "ประวัติศาสตร์",
  27: "สยองขวัญ",
  10402: "เพลง",
  9648: "ลึกลับ",
  10749: "โรแมนติก",
  878: "ไซไฟ",
  10770: "หนังโทรทัศน์",
  53: "ระทึกขวัญ",
  10752: "สงคราม",
  37: "ตะวันตก",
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
  imdbId?: string | null;
  tmdbRating?: number | null;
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
  imdb_id?: string | null;
  vote_average?: number | null;
  vote_count?: number | null;
}

export type ExploreCategory =
  | "trending"
  | "now_playing"
  | "top_rated"
  | "upcoming";

export type ExploreSort =
  | "popularity.desc"
  | "vote_average.desc"
  | "primary_release_date.desc";

export interface TmdbExploreResponse {
  results: TmdbMovieResult[];
  page: number;
  totalPages: number;
}

export interface ExploreTmdbMoviesOptions {
  category?: ExploreCategory;
  genreId?: number | null;
  sort?: ExploreSort | null;
  query?: string | null;
  page?: number;
  locale?: Locale;
}

export function getTmdbGenres(
  locale: Locale = "en",
): Array<{ id: number; name: string }> {
  const source = locale === "th" ? TMDB_MOVIE_GENRE_MAP_TH : TMDB_MOVIE_GENRE_MAP;
  return Object.entries(source).map(([id, name]) => ({
    id: Number(id),
    name,
  }));
}

interface RawTmdbSearchResponse {
  page?: number;
  total_pages?: number;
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

function normalizeGenres(
  raw: RawTmdbMovie,
  locale: Locale = "en",
): string[] {
  if (Array.isArray(raw.genres)) {
    return raw.genres
      .map((genre) => genre.name?.trim() ?? "")
      .filter((name) => name.length > 0);
  }
  if (Array.isArray(raw.genre_ids)) {
    const genreMap =
      locale === "th" ? TMDB_MOVIE_GENRE_MAP_TH : TMDB_MOVIE_GENRE_MAP;
    return raw.genre_ids
      .map((id) => genreMap[id] ?? TMDB_MOVIE_GENRE_MAP[id])
      .filter((name): name is string => Boolean(name));
  }
  return [];
}

function normalizeTmdbRating(
  voteAverage?: number | null,
  voteCount?: number | null,
): number | null {
  if (typeof voteAverage !== "number" || !Number.isFinite(voteAverage)) {
    return null;
  }
  if (voteCount === 0 || voteAverage <= 0 || voteAverage > 10) {
    return null;
  }
  return Math.round(voteAverage * 10) / 10;
}

function normalizeTmdbMovie(
  raw: RawTmdbMovie,
  locale: Locale = "en",
): TmdbMovieResult {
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

  const imdbId = normalizeImdbId(raw.imdb_id);
  const tmdbRating = normalizeTmdbRating(raw.vote_average, raw.vote_count);

  return {
    tmdbId: raw.id,
    title,
    originalTitle: normalizeOptionalText(raw.original_title),
    year: extractYear(raw.release_date),
    genres: normalizeGenres(raw, locale),
    runtimeMin,
    overview: normalizeOptionalText(raw.overview),
    posterPath: normalizePosterPath(raw.poster_path),
    ...(imdbId ? { imdbId } : {}),
    ...(tmdbRating !== null ? { tmdbRating } : {}),
  };
}

async function fetchTmdbJson<T>(
  path: string,
  params: Record<string, string> = {},
  revalidateSeconds?: number,
): Promise<T> {
  const apiKey = getTmdbApiKey();
  const url = new URL(`${TMDB_API_BASE_URL}${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  url.searchParams.set("api_key", apiKey);

  const fetchOptions: RequestInit & { next?: { revalidate: number } } = {
    headers: { Accept: "application/json" },
    ...(typeof revalidateSeconds === "number"
      ? { next: { revalidate: revalidateSeconds } }
      : {}),
  };

  let response: Response;
  try {
    response = await fetch(url.toString(), fetchOptions);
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

async function fetchLocalizedMoviePage(
  path: string,
  params: Record<string, string>,
  locale: Locale,
  revalidateSeconds?: number,
): Promise<TmdbExploreResponse> {
  const tmdbLanguage = locale === "th" ? "th-TH" : "en-US";
  const data = await fetchTmdbJson<RawTmdbSearchResponse>(
    path,
    { ...params, language: tmdbLanguage },
    revalidateSeconds,
  );

  const rawResults = Array.isArray(data.results) ? data.results : [];
  let normalized = rawResults
    .filter((item) => typeof item?.id === "number")
    .map((item) => normalizeTmdbMovie(item, locale));

  if (locale === "th" && normalized.some((item) => !item.overview)) {
    try {
      const enData = await fetchTmdbJson<RawTmdbSearchResponse>(
        path,
        { ...params, language: "en-US" },
        revalidateSeconds,
      );
      const enMap = new Map<number, TmdbMovieResult>();
      for (const rawItem of enData.results ?? []) {
        if (typeof rawItem?.id === "number") {
          enMap.set(rawItem.id, normalizeTmdbMovie(rawItem, "en"));
        }
      }
      normalized = normalized.map((item) => {
        const fallback = enMap.get(item.tmdbId);
        if (!fallback) {
          return item;
        }
        return {
          ...item,
          title: item.title === "Untitled" ? fallback.title : item.title,
          overview: item.overview ?? fallback.overview,
        };
      });
    } catch {
      // Return Thai results gracefully if English overview fallback fails.
    }
  }

  const page =
    typeof data.page === "number" && data.page >= 1 ? Math.round(data.page) : 1;
  const rawTotalPages =
    typeof data.total_pages === "number" && data.total_pages >= 1
      ? Math.round(data.total_pages)
      : 1;

  return {
    results: normalized,
    page,
    totalPages: Math.min(rawTotalPages, 500),
  };
}

/**
 * Searches TMDB movies server-side and returns normalized results (including `overview`).
 * When `locale === "th"`, queries `language=th-TH` and falls back to `en-US` overviews
 * for any result whose Thai synopsis is missing on TMDB.
 */
export async function searchTmdbMovies(
  query: string,
  locale: Locale = "en",
): Promise<TmdbMovieResult[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const pageData = await fetchLocalizedMoviePage(
    "/search/movie",
    {
      query: trimmed,
      include_adult: "false",
      page: "1",
    },
    locale,
  );

  return pageData.results;
}

const EXPLORE_CATEGORY_PATHS: Record<ExploreCategory, string> = {
  trending: "/trending/movie/week",
  now_playing: "/movie/now_playing",
  top_rated: "/movie/top_rated",
  upcoming: "/movie/upcoming",
};

const EXPLORE_REVALIDATE_SECONDS = 1800;

/**
 * Fetches curated/discoverable TMDB movie lists (Trending, Now Playing, Top Rated,
 * Upcoming, genre discovery, or keyword search) with 30-minute server caching.
 */
export async function exploreTmdbMovies({
  category = "trending",
  genreId = null,
  sort = null,
  query = null,
  page = 1,
  locale = "en",
}: ExploreTmdbMoviesOptions = {}): Promise<TmdbExploreResponse> {
  const safePage = Math.max(1, Math.min(500, Math.round(page)));
  const trimmedQuery = query?.trim() ?? "";

  if (trimmedQuery.length > 0) {
    return fetchLocalizedMoviePage(
      "/search/movie",
      {
        query: trimmedQuery,
        include_adult: "false",
        page: String(safePage),
      },
      locale,
      EXPLORE_REVALIDATE_SECONDS,
    );
  }

  const hasGenre =
    typeof genreId === "number" && Number.isInteger(genreId) && genreId > 0;
  const hasCustomSort = Boolean(sort);

  if (hasGenre || hasCustomSort) {
    const sortBy = sort ?? "popularity.desc";
    const params: Record<string, string> = {
      include_adult: "false",
      sort_by: sortBy,
      page: String(safePage),
    };
    if (hasGenre) {
      params.with_genres = String(genreId);
    }
    if (sortBy === "vote_average.desc") {
      params["vote_count.gte"] = "200";
    }
    return fetchLocalizedMoviePage(
      "/discover/movie",
      params,
      locale,
      EXPLORE_REVALIDATE_SECONDS,
    );
  }

  return fetchLocalizedMoviePage(
    EXPLORE_CATEGORY_PATHS[category],
    {
      include_adult: "false",
      page: String(safePage),
    },
    locale,
    EXPLORE_REVALIDATE_SECONDS,
  );
}

/**
 * Fetches full TMDB movie details (including runtime, genres, and `overview`) by TMDB ID.
 * When `locale === "th"` and TMDB lacks a Thai overview, falls back to the `en-US` overview.
 */
export async function getTmdbMovieDetails(
  tmdbId: number,
  locale: Locale = "en",
): Promise<TmdbMovieResult> {
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    throw new Error("Invalid TMDB movie ID");
  }

  const tmdbLanguage = locale === "th" ? "th-TH" : "en-US";
  const data = await fetchTmdbJson<RawTmdbMovie>(`/movie/${tmdbId}`, {
    language: tmdbLanguage,
  });

  const normalized = normalizeTmdbMovie(data, locale);

  if (locale === "th" && !normalized.overview) {
    try {
      const enData = await fetchTmdbJson<RawTmdbMovie>(`/movie/${tmdbId}`, {
        language: "en-US",
      });
      const fallback = normalizeTmdbMovie(enData, "en");
      return {
        ...normalized,
        title: normalized.title === "Untitled" ? fallback.title : normalized.title,
        overview: normalized.overview ?? fallback.overview,
        runtimeMin: normalized.runtimeMin ?? fallback.runtimeMin,
        genres: normalized.genres.length > 0 ? normalized.genres : fallback.genres,
      };
    } catch {
      // Return localized result gracefully if English overview fallback fails.
    }
  }

  return normalized;
}
