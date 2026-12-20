import { normalizeTmdbGenres } from "./genres";
import {
  TmdbUnavailableError,
  type ExploreCategory,
  type ExploreMediaType,
  type ExploreSort,
  type ExploreTmdbMoviesOptions,
  type RawTmdbMovie,
  type RawTmdbSearchResponse,
  type TmdbExploreResponse,
  type TmdbMediaType,
  type TmdbMovieResult,
} from "./types";

const TMDB_API_BASE_URL = "https://api.themoviedb.org/3";
const IMDB_ID_PATTERN = /^tt\d{5,}$/i;
const EXPLORE_REVALIDATE_SECONDS = 1800;
const DETAIL_REVALIDATE_SECONDS = 86400;

const EXPLORE_MOVIE_PATHS: Record<ExploreCategory, string> = {
  trending: "/trending/movie/week",
  now_playing: "/movie/now_playing",
  top_rated: "/movie/top_rated",
  upcoming: "/movie/upcoming",
};

const EXPLORE_TV_PATHS: Record<ExploreCategory, string> = {
  trending: "/trending/tv/week",
  now_playing: "/tv/on_the_air",
  top_rated: "/tv/top_rated",
  upcoming: "/tv/airing_today",
};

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
  defaultMediaType: TmdbMediaType = "movie",
): TmdbMovieResult {
  const mediaType: TmdbMediaType =
    raw.media_type === "tv"
      ? "tv"
      : raw.media_type === "movie"
        ? "movie"
        : defaultMediaType;

  const title =
    normalizeOptionalText(raw.title) ??
    normalizeOptionalText(raw.name) ??
    normalizeOptionalText(raw.original_title) ??
    normalizeOptionalText(raw.original_name) ??
    "Untitled";
  const originalTitle =
    normalizeOptionalText(raw.original_title) ??
    normalizeOptionalText(raw.original_name);
  const rawRuntime =
    typeof raw.runtime === "number"
      ? raw.runtime
      : Array.isArray(raw.episode_run_time) &&
          typeof raw.episode_run_time[0] === "number"
        ? raw.episode_run_time[0]
        : null;
  const runtimeMin =
    typeof rawRuntime === "number" &&
    Number.isFinite(rawRuntime) &&
    rawRuntime > 0
      ? Math.round(rawRuntime)
      : null;

  const imdbId = normalizeImdbId(raw.imdb_id ?? raw.external_ids?.imdb_id);
  const tmdbRating = normalizeTmdbRating(raw.vote_average, raw.vote_count);

  return {
    tmdbId: raw.id,
    ...(mediaType === "tv" ? { mediaType: "tv" as const } : {}),
    title,
    originalTitle,
    year: extractYear(raw.release_date ?? raw.first_air_date),
    genres: normalizeTmdbGenres(raw, mediaType),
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

function isSupportedMediaItem(raw: RawTmdbMovie): boolean {
  if (typeof raw?.id !== "number") {
    return false;
  }
  if (raw.media_type && raw.media_type !== "movie" && raw.media_type !== "tv") {
    return false;
  }
  return true;
}

async function fetchTmdbPage(
  path: string,
  params: Record<string, string>,
  defaultMediaType: TmdbMediaType = "movie",
  revalidateSeconds?: number,
  { includeReleaseDate = false } = {},
): Promise<TmdbExploreResponse> {
  const data = await fetchTmdbJson<RawTmdbSearchResponse>(
    path,
    { ...params, language: "en-US" },
    revalidateSeconds,
  );

  const rawResults = Array.isArray(data.results) ? data.results : [];
  const normalized = rawResults.filter(isSupportedMediaItem).map((item) => {
    const movie = normalizeTmdbMovie(item, defaultMediaType);
    if (!includeReleaseDate) return movie;

    const releaseDate = normalizeOptionalText(
      movie.mediaType === "tv" ? item.first_air_date : item.release_date,
    );
    return releaseDate ? { ...movie, releaseDate } : movie;
  });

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

function resolveSearchConfig(mediaType: ExploreMediaType): {
  searchPath: string;
  defaultType: TmdbMediaType;
} {
  return {
    searchPath:
      mediaType === "tv"
        ? "/search/tv"
        : mediaType === "all"
          ? "/search/multi"
          : "/search/movie",
    defaultType: mediaType === "tv" ? "tv" : "movie",
  };
}

/**
 * Searches TMDB movies and/or TV series server-side and returns normalized results.
 * Defaults to `"movie"` when `mediaType` is omitted; supports `"tv"` and `"all"` (`/search/multi`).
 */
export async function searchTmdbMovies(
  query: string,
  _locale: string = "en",
  mediaType: ExploreMediaType = "movie",
): Promise<TmdbMovieResult[]> {
  void _locale;
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const { searchPath, defaultType } = resolveSearchConfig(mediaType);
  const pageData = await fetchTmdbPage(
    searchPath,
    {
      query: trimmed,
      include_adult: "false",
      page: "1",
    },
    defaultType,
  );

  return pageData.results;
}

function interleaveMediaResults(
  movies: TmdbMovieResult[],
  series: TmdbMovieResult[],
): TmdbMovieResult[] {
  const merged: TmdbMovieResult[] = [];
  const maxLen = Math.max(movies.length, series.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (movies[i]) merged.push(movies[i]!);
    if (series[i]) merged.push(series[i]!);
  }
  return merged;
}

async function exploreSingleMediaType({
  category,
  singleType,
  genreId,
  sort,
  safePage,
}: {
  category: ExploreCategory;
  singleType: TmdbMediaType;
  genreId: number | null;
  sort: ExploreSort | null;
  safePage: number;
}): Promise<TmdbExploreResponse> {
  const hasGenre =
    typeof genreId === "number" && Number.isInteger(genreId) && genreId > 0;
  const hasCustomSort = Boolean(sort);

  if (hasGenre || hasCustomSort) {
    const rawSort = sort ?? "popularity.desc";
    const sortBy =
      singleType === "tv" && rawSort === "primary_release_date.desc"
        ? "first_air_date.desc"
        : rawSort;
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
    return fetchTmdbPage(
      singleType === "tv" ? "/discover/tv" : "/discover/movie",
      params,
      singleType,
      EXPLORE_REVALIDATE_SECONDS,
    );
  }

  const path =
    singleType === "tv"
      ? EXPLORE_TV_PATHS[category]
      : EXPLORE_MOVIE_PATHS[category];

  return fetchTmdbPage(
    path,
    {
      include_adult: "false",
      page: String(safePage),
    },
    singleType,
    EXPLORE_REVALIDATE_SECONDS,
  );
}

/**
 * Fetches curated/discoverable TMDB movie and/or TV series lists with 30-minute server caching.
 */
export async function exploreTmdbMovies({
  category = "trending",
  mediaType = "movie",
  genreId = null,
  sort = null,
  query = null,
  page = 1,
  locale: _locale = "en",
}: ExploreTmdbMoviesOptions = {}): Promise<TmdbExploreResponse> {
  void _locale;
  const safePage = Math.max(1, Math.min(500, Math.round(page)));
  const trimmedQuery = query?.trim() ?? "";

  if (trimmedQuery.length > 0) {
    const { searchPath, defaultType } = resolveSearchConfig(mediaType);
    return fetchTmdbPage(
      searchPath,
      {
        query: trimmedQuery,
        include_adult: "false",
        page: String(safePage),
      },
      defaultType,
      EXPLORE_REVALIDATE_SECONDS,
      { includeReleaseDate: true },
    );
  }

  if (mediaType === "all") {
    const hasGenre =
      typeof genreId === "number" && Number.isInteger(genreId) && genreId > 0;
    const hasCustomSort = Boolean(sort);

    if (!hasGenre && !hasCustomSort && category === "trending") {
      return fetchTmdbPage(
        "/trending/all/week",
        {
          include_adult: "false",
          page: String(safePage),
        },
        "movie",
        EXPLORE_REVALIDATE_SECONDS,
      );
    }

    const [moviePage, tvPage] = await Promise.all([
      exploreSingleMediaType({
        category,
        singleType: "movie",
        genreId,
        sort,
        safePage,
      }),
      exploreSingleMediaType({
        category,
        singleType: "tv",
        genreId,
        sort,
        safePage,
      }),
    ]);

    return {
      results: interleaveMediaResults(moviePage.results, tvPage.results),
      page: safePage,
      totalPages: Math.max(moviePage.totalPages, tvPage.totalPages),
    };
  }

  return exploreSingleMediaType({
    category,
    singleType: mediaType,
    genreId,
    sort,
    safePage,
  });
}

/**
 * Fetches full TMDB movie or TV series details (including runtime, genres, `overview`,
 * and IMDb ID) by TMDB ID and `mediaType`.
 */
export async function getTmdbMovieDetails(
  tmdbId: number,
  _locale: string = "en",
  mediaType: TmdbMediaType = "movie",
): Promise<TmdbMovieResult> {
  void _locale;
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    throw new Error("Invalid TMDB movie ID");
  }

  const detailPath = mediaType === "tv" ? `/tv/${tmdbId}` : `/movie/${tmdbId}`;
  const baseParams: Record<string, string> =
    mediaType === "tv" ? { append_to_response: "external_ids" } : {};

  const data = await fetchTmdbJson<RawTmdbMovie>(
    detailPath,
    {
      ...baseParams,
      language: "en-US",
    },
    DETAIL_REVALIDATE_SECONDS,
  );

  return normalizeTmdbMovie(data, mediaType);
}

export async function getExploreDetails(id: number, type: TmdbMediaType) {
  const raw = await fetchTmdbJson<RawTmdbMovie>(
    `/${type}/${id}`,
    { language: "en-US" },
    DETAIL_REVALIDATE_SECONDS,
  );
  return {
    runtimeMin: normalizeTmdbMovie(raw, type).runtimeMin,
    date: (type === "tv" ? raw.first_air_date : raw.release_date) || null,
  };
}

export type ExploreDetails = Awaited<ReturnType<typeof getExploreDetails>>;
