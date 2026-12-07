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

export type TmdbMediaType = "movie" | "tv";
export type ExploreMediaType = "all" | "movie" | "tv";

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

export const TMDB_TV_GENRE_MAP_TH: Record<number, string> = {
  10759: "แอ็กชันและผจญภัย",
  16: "แอนิเมชัน",
  35: "ตลก",
  80: "อาชญากรรม",
  99: "สารคดี",
  18: "ดราม่า",
  10751: "ครอบครัว",
  10762: "เด็ก",
  9648: "ลึกลับ",
  10763: "ข่าว",
  10764: "เรียลลิตี้",
  10765: "ไซไฟและแฟนตาซี",
  10766: "ละคร",
  10767: "ทอล์กโชว์",
  10768: "สงครามและการเมือง",
  37: "ตะวันตก",
};

const THAI_CHAR_PATTERN = /[\u0E00-\u0E7F]/;

const TMDB_TH_GENRE_ALIASES_TO_EN: Record<string, string> = {
  // TMDB API th-TH genre names that differ from TMDB_*_GENRE_MAP_TH labels
  "บู๊": "Action",
  "ผจญ": "Adventure",
  "แอนิเมชั่น": "Animation",
  "นิยายวิทยาศาสตร์": "Science Fiction",
  "ภาพยนตร์โทรทัศน์": "TV Movie",
  "ความรัก": "Romance",
  "จินตนาการ": "Fantasy",
  "ดนตรี": "Music",
  "ชีวิต": "Drama",
  "แนวนิยายวิทยาศาสตร์": "Science Fiction",
};

function buildGenreTranslationMaps(): {
  thToEnMovie: Map<string, string>;
  thToEnTv: Map<string, string>;
  enToThMovie: Map<string, string>;
  enToThTv: Map<string, string>;
} {
  const thToEnMovie = new Map<string, string>();
  const thToEnTv = new Map<string, string>();
  const enToThMovie = new Map<string, string>();
  const enToThTv = new Map<string, string>();

  for (const [idStr, enName] of Object.entries(TMDB_MOVIE_GENRE_MAP)) {
    const thName = TMDB_MOVIE_GENRE_MAP_TH[Number(idStr)];
    if (thName) {
      thToEnMovie.set(thName.toLowerCase(), enName);
      enToThMovie.set(enName.toLowerCase(), thName);
    }
  }

  for (const [idStr, enName] of Object.entries(TMDB_TV_GENRE_MAP)) {
    const thName = TMDB_TV_GENRE_MAP_TH[Number(idStr)];
    if (thName) {
      thToEnTv.set(thName.toLowerCase(), enName);
      enToThTv.set(enName.toLowerCase(), thName);
    }
  }

  for (const [thAlias, enName] of Object.entries(TMDB_TH_GENRE_ALIASES_TO_EN)) {
    thToEnMovie.set(thAlias.toLowerCase(), enName);
    thToEnTv.set(thAlias.toLowerCase(), enName);
  }

  return { thToEnMovie, thToEnTv, enToThMovie, enToThTv };
}

const GENRE_TRANSLATION_MAPS = buildGenreTranslationMaps();

/**
 * Returns `true` when `value` contains any Thai script characters.
 */
export function containsThaiText(value?: string | null): boolean {
  return Boolean(value && THAI_CHAR_PATTERN.test(value));
}

/**
 * Translates cached TMDB genre names between Thai and English for the target `locale`,
 * preserving unknown custom genres and deduplicating case-insensitively.
 */
export function localizeTmdbGenres(
  genres: readonly string[] | null | undefined,
  locale: Locale,
  mediaType: TmdbMediaType = "movie",
): string[] {
  if (!Array.isArray(genres) || genres.length === 0) {
    return [];
  }

  const primaryMap =
    locale === "en"
      ? mediaType === "tv"
        ? GENRE_TRANSLATION_MAPS.thToEnTv
        : GENRE_TRANSLATION_MAPS.thToEnMovie
      : mediaType === "tv"
        ? GENRE_TRANSLATION_MAPS.enToThTv
        : GENRE_TRANSLATION_MAPS.enToThMovie;

  const fallbackMap =
    locale === "en"
      ? mediaType === "tv"
        ? GENRE_TRANSLATION_MAPS.thToEnMovie
        : GENRE_TRANSLATION_MAPS.thToEnTv
      : mediaType === "tv"
        ? GENRE_TRANSLATION_MAPS.enToThMovie
        : GENRE_TRANSLATION_MAPS.enToThTv;

  const seen = new Set<string>();
  const result: string[] = [];

  for (const rawGenre of genres) {
    const trimmed = rawGenre.trim();
    if (!trimmed) {
      continue;
    }
    const lookupKey = trimmed.toLowerCase();
    const translated =
      primaryMap.get(lookupKey) ?? fallbackMap.get(lookupKey) ?? trimmed;
    const dedupeKey = translated.toLowerCase();
    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey);
      result.push(translated);
    }
  }

  return result;
}

/**
 * Determines whether a cached DB movie row needs a localized TMDB detail fetch
 * for `locale` (e.g., Thai locale, missing metadata, or Thai cached text viewed in English).
 */
export function needsLocalizedMovieFetch(
  movie: {
    tmdb_id: number | null;
    title: string;
    overview: string | null;
    genres: string[] | null;
    imdb_id?: string | null;
    tmdb_rating?: number | null;
  },
  locale: Locale,
): boolean {
  if (!movie.tmdb_id) {
    return false;
  }

  if (
    locale === "th" ||
    !movie.overview ||
    !movie.imdb_id ||
    movie.tmdb_rating == null
  ) {
    return true;
  }

  return (
    containsThaiText(movie.title) ||
    containsThaiText(movie.overview) ||
    (movie.genres ?? []).some((genre) => containsThaiText(genre))
  );
}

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
  mediaType?: ExploreMediaType;
  genreId?: number | null;
  sort?: ExploreSort | null;
  query?: string | null;
  page?: number;
  locale?: Locale;
}

export function getTmdbGenres(
  locale: Locale = "en",
  mediaType: ExploreMediaType = "movie",
): Array<{ id: number; name: string }> {
  const movieMap =
    locale === "th" ? TMDB_MOVIE_GENRE_MAP_TH : TMDB_MOVIE_GENRE_MAP;
  const tvMap = locale === "th" ? TMDB_TV_GENRE_MAP_TH : TMDB_TV_GENRE_MAP;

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
  mediaType: TmdbMediaType = "movie",
): string[] {
  if (Array.isArray(raw.genres)) {
    return raw.genres
      .map((genre) => genre.name?.trim() ?? "")
      .filter((name) => name.length > 0);
  }
  if (Array.isArray(raw.genre_ids)) {
    const movieMap =
      locale === "th" ? TMDB_MOVIE_GENRE_MAP_TH : TMDB_MOVIE_GENRE_MAP;
    const tvMap = locale === "th" ? TMDB_TV_GENRE_MAP_TH : TMDB_TV_GENRE_MAP;
    const primaryMap = mediaType === "tv" ? tvMap : movieMap;
    const fallbackMap =
      mediaType === "tv" ? TMDB_TV_GENRE_MAP : TMDB_MOVIE_GENRE_MAP;

    return raw.genre_ids
      .map(
        (id) =>
          primaryMap[id] ??
          fallbackMap[id] ??
          movieMap[id] ??
          TMDB_MOVIE_GENRE_MAP[id],
      )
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
    genres: normalizeGenres(raw, locale, mediaType),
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

async function fetchLocalizedMoviePage(
  path: string,
  params: Record<string, string>,
  locale: Locale,
  defaultMediaType: TmdbMediaType = "movie",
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
    .filter(isSupportedMediaItem)
    .map((item) => normalizeTmdbMovie(item, locale, defaultMediaType));

  if (locale === "th" && normalized.some((item) => !item.overview)) {
    try {
      const enData = await fetchTmdbJson<RawTmdbSearchResponse>(
        path,
        { ...params, language: "en-US" },
        revalidateSeconds,
      );
      const enMap = new Map<string, TmdbMovieResult>();
      for (const rawItem of enData.results ?? []) {
        if (isSupportedMediaItem(rawItem)) {
          const item = normalizeTmdbMovie(rawItem, "en", defaultMediaType);
          enMap.set(`${item.mediaType ?? "movie"}:${item.tmdbId}`, item);
        }
      }
      normalized = normalized.map((item) => {
        const fallback = enMap.get(
          `${item.mediaType ?? "movie"}:${item.tmdbId}`,
        );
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
 * Searches TMDB movies and/or TV series server-side and returns normalized results.
 * Defaults to `"movie"` when `mediaType` is omitted; supports `"tv"` and `"all"` (`/search/multi`).
 */
export async function searchTmdbMovies(
  query: string,
  locale: Locale = "en",
  mediaType: ExploreMediaType = "movie",
): Promise<TmdbMovieResult[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const searchPath =
    mediaType === "tv"
      ? "/search/tv"
      : mediaType === "all"
        ? "/search/multi"
        : "/search/movie";
  const defaultType: TmdbMediaType = mediaType === "tv" ? "tv" : "movie";

  const pageData = await fetchLocalizedMoviePage(
    searchPath,
    {
      query: trimmed,
      include_adult: "false",
      page: "1",
    },
    locale,
    defaultType,
  );

  return pageData.results;
}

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

const EXPLORE_REVALIDATE_SECONDS = 1800;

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
  locale,
}: {
  category: ExploreCategory;
  singleType: TmdbMediaType;
  genreId: number | null;
  sort: ExploreSort | null;
  safePage: number;
  locale: Locale;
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
    return fetchLocalizedMoviePage(
      singleType === "tv" ? "/discover/tv" : "/discover/movie",
      params,
      locale,
      singleType,
      EXPLORE_REVALIDATE_SECONDS,
    );
  }

  const path =
    singleType === "tv"
      ? EXPLORE_TV_PATHS[category]
      : EXPLORE_MOVIE_PATHS[category];

  return fetchLocalizedMoviePage(
    path,
    {
      include_adult: "false",
      page: String(safePage),
    },
    locale,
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
  locale = "en",
}: ExploreTmdbMoviesOptions = {}): Promise<TmdbExploreResponse> {
  const safePage = Math.max(1, Math.min(500, Math.round(page)));
  const trimmedQuery = query?.trim() ?? "";

  if (trimmedQuery.length > 0) {
    const searchPath =
      mediaType === "tv"
        ? "/search/tv"
        : mediaType === "all"
          ? "/search/multi"
          : "/search/movie";
    const defaultType: TmdbMediaType = mediaType === "tv" ? "tv" : "movie";
    return fetchLocalizedMoviePage(
      searchPath,
      {
        query: trimmedQuery,
        include_adult: "false",
        page: String(safePage),
      },
      locale,
      defaultType,
      EXPLORE_REVALIDATE_SECONDS,
    );
  }

  if (mediaType === "all") {
    const hasGenre =
      typeof genreId === "number" && Number.isInteger(genreId) && genreId > 0;
    const hasCustomSort = Boolean(sort);

    if (!hasGenre && !hasCustomSort && category === "trending") {
      return fetchLocalizedMoviePage(
        "/trending/all/week",
        {
          include_adult: "false",
          page: String(safePage),
        },
        locale,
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
        locale,
      }),
      exploreSingleMediaType({
        category,
        singleType: "tv",
        genreId,
        sort,
        safePage,
        locale,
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
    locale,
  });
}

const DETAIL_REVALIDATE_SECONDS = 86400;

/**
 * Fetches full TMDB movie or TV series details (including runtime, genres, `overview`,
 * and IMDb ID) by TMDB ID and `mediaType`.
 */
export async function getTmdbMovieDetails(
  tmdbId: number,
  locale: Locale = "en",
  mediaType: TmdbMediaType = "movie",
): Promise<TmdbMovieResult> {
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    throw new Error("Invalid TMDB movie ID");
  }

  const detailPath = mediaType === "tv" ? `/tv/${tmdbId}` : `/movie/${tmdbId}`;
  const baseParams: Record<string, string> =
    mediaType === "tv" ? { append_to_response: "external_ids" } : {};

  const tmdbLanguage = locale === "th" ? "th-TH" : "en-US";
  const data = await fetchTmdbJson<RawTmdbMovie>(
    detailPath,
    {
      ...baseParams,
      language: tmdbLanguage,
    },
    DETAIL_REVALIDATE_SECONDS,
  );

  const normalized = normalizeTmdbMovie(data, locale, mediaType);

  if (locale === "th" && !normalized.overview) {
    try {
      const enData = await fetchTmdbJson<RawTmdbMovie>(
        detailPath,
        {
          ...baseParams,
          language: "en-US",
        },
        DETAIL_REVALIDATE_SECONDS,
      );
      const fallback = normalizeTmdbMovie(enData, "en", mediaType);
      return {
        ...normalized,
        title: normalized.title === "Untitled" ? fallback.title : normalized.title,
        overview: normalized.overview ?? fallback.overview,
        runtimeMin: normalized.runtimeMin ?? fallback.runtimeMin,
        genres: normalized.genres.length > 0 ? normalized.genres : fallback.genres,
        imdbId: normalized.imdbId ?? fallback.imdbId,
      };
    } catch {
      // Return localized result gracefully if English overview fallback fails.
    }
  }

  return normalized;
}
