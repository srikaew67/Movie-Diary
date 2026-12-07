import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { z } from "zod";

import { RATING_MAX, RATING_MIN } from "@/lib/config";
import {
  getTodayDateString,
  parseIsoDate,
  type IsoDateParts,
} from "@/lib/date";
import { getSignedMediaUrls } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import {
  getTmdbPosterUrl,
  localizeTmdbGenres,
  type TmdbMediaType,
} from "@/lib/tmdb";
import type { Database, Movie } from "@/types/database";

export { getTmdbPosterUrl };

export interface EntryProfile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  avatarSignedUrl?: string | null;
  accent_color: string | null;
}

export interface DiaryRatingView {
  id: string;
  entry_id: string;
  user_id: string;
  score: number | null;
  note: string | null;
  updated_at: string;
  profile: EntryProfile | null;
  isHidden: boolean;
}

export interface RawRatingRecord {
  id: string;
  entry_id: string;
  user_id: string;
  score: number | string;
  note: string | null;
  updated_at: string;
  profile?: EntryProfile | EntryProfile[] | null;
  profiles?: EntryProfile | EntryProfile[] | null;
}

export interface RawEntryPhotoRecord {
  id: string;
  entry_id: string;
  storage_path: string;
  caption: string | null;
  created_at: string;
}

export interface DiaryEntryPhoto {
  id: string;
  entry_id: string;
  storage_path: string;
  caption: string | null;
  created_at: string;
  signedUrl: string | null;
}

export interface RawEntryRecord {
  id: string;
  movie_id: string;
  watched_on: string;
  watched_where: string | null;
  occasion: string | null;
  shared_note: string | null;
  blind_rating: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  movie?: Movie | Movie[] | null;
  movies?: Movie | Movie[] | null;
  ratings?: RawRatingRecord[] | null;
  entry_photos?: RawEntryPhotoRecord[] | null;
}

export interface DiaryEntry {
  id: string;
  movie_id: string;
  watched_on: string;
  watched_where: string | null;
  occasion: string | null;
  shared_note: string | null;
  blind_rating: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  movie: Movie;
  myRating: DiaryRatingView | null;
  partnerRating: DiaryRatingView | null;
  ratings: DiaryRatingView[];
  averageScore: number | null;
  scoreDifference: number | null;
  photos?: DiaryEntryPhoto[];
  posterSignedUrl?: string | null;
  ownerUserId?: string | null;
  partnerUserId?: string | null;
  ownerProfile?: EntryProfile | null;
  partnerProfile?: EntryProfile | null;
}

export type HigherByFilter = "me" | "partner" | "tie";

export interface TimelineQueryParams {
  page?: number;
  pageSize?: number;
  q?: string;
  year?: number;
  genre?: string;
  minScore?: number;
  maxScore?: number;
  higherBy?: HigherByFilter;
}

export interface TimelineEntriesResult {
  entries: DiaryEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  currentUserId: string;
  availableYears: number[];
  availableGenres: string[];
}

export interface OnThisDayEntry {
  entry: DiaryEntry;
  yearsAgo: number;
}

export interface HomeDiaryQueryParams extends TimelineQueryParams {
  monthDay?: string;
}

export interface HomeDiaryData {
  timeline: TimelineEntriesResult;
  onThisDayEntries: OnThisDayEntry[];
}

const DEFAULT_PAGE_SIZE = 20;
const MONTH_DAY_PATTERN = /^(\d{2})-(\d{2})$/;
const uuidSchema = z.string().uuid();

const BASE_ENTRY_SELECT = `
  id,
  movie_id,
  watched_on,
  watched_where,
  occasion,
  shared_note,
  blind_rating,
  created_by,
  created_at,
  updated_at,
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
  ratings (
    id,
    entry_id,
    user_id,
    score,
    note,
    updated_at,
    profile:profiles (
      id,
      display_name,
      avatar_url,
      accent_color
    )
  )
`;

export const TIMELINE_ENTRY_SELECT = BASE_ENTRY_SELECT;

export const ENTRY_DETAIL_SELECT = `${BASE_ENTRY_SELECT.trimEnd()},
  entry_photos (
    id,
    entry_id,
    storage_path,
    caption,
    created_at
  )
`;

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/**
 * Projects a raw entry row for `currentUserId` and enforces blind-rating protection:
 * when `entry.blind_rating === true` and `currentUserId` has not submitted a rating row,
 * partner `score` and `note` are redacted to `null` with `isHidden: true`.
 */
export function redactBlindPartnerRating(
  entry: RawEntryRecord,
  currentUserId: string,
): DiaryEntry {
  const movie = unwrapSingle(entry.movie) ?? unwrapSingle(entry.movies);
  if (!movie) {
    throw new Error(`Entry ${entry.id} is missing joined movie metadata`);
  }

  const rawRatings = Array.isArray(entry.ratings) ? entry.ratings : [];
  const hasCurrentUserRated = rawRatings.some(
    (rating) => rating.user_id === currentUserId,
  );
  const shouldRedactPartner =
    entry.blind_rating === true && !hasCurrentUserRated;

  const projectedRatings: DiaryRatingView[] = rawRatings.map((rating) => {
    const isMine = rating.user_id === currentUserId;
    const isHidden = !isMine && shouldRedactPartner;
    const profile =
      unwrapSingle(rating.profile) ?? unwrapSingle(rating.profiles);

    return {
      id: rating.id,
      entry_id: rating.entry_id,
      user_id: rating.user_id,
      score: isHidden ? null : Number(rating.score),
      note: isHidden ? null : rating.note,
      updated_at: rating.updated_at,
      profile,
      isHidden,
    };
  });

  const myRating =
    projectedRatings.find((rating) => rating.user_id === currentUserId) ?? null;
  const partnerRating =
    projectedRatings.find((rating) => rating.user_id !== currentUserId) ?? null;

  const visibleScores = projectedRatings
    .filter((rating) => !rating.isHidden && rating.score !== null)
    .map((rating) => rating.score as number);

  const averageScore =
    visibleScores.length > 0
      ? Math.round(
          (visibleScores.reduce((sum, score) => sum + score, 0) /
            visibleScores.length) *
            100,
        ) / 100
      : null;

  const scoreDifference =
    myRating?.score !== null &&
    myRating?.score !== undefined &&
    partnerRating &&
    !partnerRating.isHidden &&
    partnerRating.score !== null
      ? Math.round(Math.abs(myRating.score - partnerRating.score) * 10) / 10
      : null;

  const rawPhotos = Array.isArray(entry.entry_photos) ? entry.entry_photos : [];
  const photos: DiaryEntryPhoto[] = [...rawPhotos]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((photo) => ({
      id: photo.id,
      entry_id: photo.entry_id,
      storage_path: photo.storage_path,
      caption: photo.caption,
      created_at: photo.created_at,
      signedUrl: null,
    }));

  return {
    id: entry.id,
    movie_id: entry.movie_id,
    watched_on: entry.watched_on,
    watched_where: entry.watched_where,
    occasion: entry.occasion,
    shared_note: entry.shared_note,
    blind_rating: entry.blind_rating,
    created_by: entry.created_by,
    created_at: entry.created_at,
    updated_at: entry.updated_at,
    movie,
    myRating,
    partnerRating,
    ratings: projectedRatings,
    averageScore,
    scoreDifference,
    photos,
    posterSignedUrl: null,
  };
}

async function attachSignedMediaUrls(
  entries: DiaryEntry[],
  client: SupabaseClient<Database>,
  options: { includeEntryPhotos: boolean; useServerCache?: boolean },
): Promise<DiaryEntry[]> {
  if (entries.length === 0) {
    return entries;
  }

  const pathsToSign: string[] = [];
  for (const entry of entries) {
    if (!entry.movie.poster_path && entry.movie.poster_storage_path) {
      pathsToSign.push(entry.movie.poster_storage_path);
    }
    if (options.includeEntryPhotos) {
      for (const photo of entry.photos ?? []) {
        pathsToSign.push(photo.storage_path);
      }
    }
    for (const rating of entry.ratings) {
      if (rating.profile?.avatar_url) {
        pathsToSign.push(rating.profile.avatar_url);
      }
    }
  }

  const signedUrls = await getSignedMediaUrls(pathsToSign, client, {
    useServerCache: options.useServerCache,
  });

  const attachProfileAvatar = (
    rating: DiaryRatingView | null,
  ): DiaryRatingView | null => {
    if (!rating || !rating.profile) {
      return rating;
    }
    return {
      ...rating,
      profile: {
        ...rating.profile,
        avatarSignedUrl: rating.profile.avatar_url
          ? (signedUrls[rating.profile.avatar_url] ?? null)
          : null,
      },
    };
  };

  return entries.map((entry) => ({
    ...entry,
    myRating: attachProfileAvatar(entry.myRating),
    partnerRating: attachProfileAvatar(entry.partnerRating),
    ratings: entry.ratings.map(
      (rating) => attachProfileAvatar(rating) ?? rating,
    ),
    posterSignedUrl:
      !entry.movie.poster_path && entry.movie.poster_storage_path
        ? (signedUrls[entry.movie.poster_storage_path] ?? null)
        : null,
    photos: (entry.photos ?? []).map((photo) => ({
      ...photo,
      signedUrl: options.includeEntryPhotos
        ? (signedUrls[photo.storage_path] ?? null)
        : photo.signedUrl,
    })),
  }));
}

/**
 * Fetches a single diary entry by ID with joined movie, ratings, and profiles,
 * applying server-side blind-rating redaction for the current authenticated user
 * and signing private media paths.
 */
export async function getEntryById(
  entryId: string,
  client?: SupabaseClient<Database>,
): Promise<DiaryEntry | null> {
  if (!uuidSchema.safeParse(entryId).success) {
    return null;
  }

  const user = await getCurrentUser(client);
  if (!user) {
    return null;
  }

  const supabase = client ?? (await getRequestSupabaseClient());
  const { data, error } = await supabase
    .from("entries")
    .select(ENTRY_DETAIL_SELECT)
    .eq("id", entryId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch entry: ${error.message}`);
  }

  if (!data) {
    return null;
  }

  const projected = redactBlindPartnerRating(
    data as unknown as RawEntryRecord,
    user.id,
  );
  const [signedEntry] = await attachSignedMediaUrls([projected], supabase, {
    includeEntryPhotos: true,
    useServerCache: client === undefined && !isTestRuntime,
  });

  return signedEntry ?? projected;
}

const VALID_HIGHER_BY = new Set<HigherByFilter>(["me", "partner", "tie"]);

function getFirstQueryValue(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function parseBoundedScore(raw: string | undefined): number | undefined {
  if (!raw) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return undefined;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < RATING_MIN || parsed > RATING_MAX) {
    return undefined;
  }
  return parsed;
}

/**
 * Parses and sanitizes raw URL searchParams into validated `TimelineQueryParams`.
 */
export function parseTimelineSearchParams(
  rawParams: Record<string, string | string[] | undefined>,
): TimelineQueryParams {
  const rawPage = getFirstQueryValue(rawParams.page);
  const parsedPage = rawPage ? Number.parseInt(rawPage, 10) : 1;
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const rawQ = getFirstQueryValue(rawParams.q)?.trim();
  const q = rawQ ? rawQ : undefined;

  const rawYear = getFirstQueryValue(rawParams.year)?.trim();
  let year: number | undefined;
  if (rawYear && /^\d{4}$/.test(rawYear)) {
    const parsedYear = Number.parseInt(rawYear, 10);
    if (parsedYear >= 1888 && parsedYear <= 2999) {
      year = parsedYear;
    }
  }

  const rawGenre = getFirstQueryValue(rawParams.genre)?.trim();
  const genre = rawGenre ? rawGenre : undefined;

  const minScore = parseBoundedScore(getFirstQueryValue(rawParams.minScore));
  const maxScore = parseBoundedScore(getFirstQueryValue(rawParams.maxScore));

  const rawHigherBy = getFirstQueryValue(rawParams.higherBy)?.trim();
  const higherBy =
    rawHigherBy && VALID_HIGHER_BY.has(rawHigherBy as HigherByFilter)
      ? (rawHigherBy as HigherByFilter)
      : undefined;

  return {
    page,
    q,
    year,
    genre,
    minScore,
    maxScore,
    higherBy,
  };
}

function extractTimelineFacets(entries: DiaryEntry[]): {
  availableYears: number[];
  availableGenres: string[];
} {
  const yearSet = new Set<number>();
  const genreMap = new Map<string, string>();

  for (const entry of entries) {
    const dateParts = parseIsoDate(entry.watched_on);
    if (dateParts) {
      yearSet.add(dateParts.year);
    }

    for (const rawGenre of entry.movie.genres ?? []) {
      const trimmed = rawGenre.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!genreMap.has(key)) {
        genreMap.set(key, trimmed);
      }
    }
  }

  return {
    availableYears: Array.from(yearSet).sort((a, b) => b - a),
    availableGenres: Array.from(genreMap.values()).sort((a, b) =>
      a.localeCompare(b),
    ),
  };
}

function matchesTimelineFilters(
  entry: DiaryEntry,
  params: TimelineQueryParams,
): boolean {
  const normalizedQuery = params.q?.trim().toLowerCase();
  if (normalizedQuery) {
    const titleMatches = entry.movie.title
      .toLowerCase()
      .includes(normalizedQuery);
    const originalTitleMatches =
      entry.movie.original_title?.toLowerCase().includes(normalizedQuery) ??
      false;
    if (!titleMatches && !originalTitleMatches) {
      return false;
    }
  }

  if (typeof params.year === "number" && Number.isFinite(params.year)) {
    const watchedYear = parseIsoDate(entry.watched_on)?.year;
    if (watchedYear !== params.year) {
      return false;
    }
  }

  const normalizedGenre = params.genre?.trim().toLowerCase();
  if (normalizedGenre) {
    const mediaType: TmdbMediaType =
      entry.movie.media_type === "tv" ? "tv" : "movie";
    const canonicalParamGenre = (
      localizeTmdbGenres([params.genre!], "en", mediaType)[0] ?? params.genre!
    )
      .trim()
      .toLowerCase();
    const hasGenre = (entry.movie.genres ?? []).some((g) => {
      const trimmed = g.trim().toLowerCase();
      if (trimmed === normalizedGenre) {
        return true;
      }
      const canonicalEntryGenre = (
        localizeTmdbGenres([g], "en", mediaType)[0] ?? g
      )
        .trim()
        .toLowerCase();
      return canonicalEntryGenre === canonicalParamGenre;
    });
    if (!hasGenre) {
      return false;
    }
  }

  if (typeof params.minScore === "number" && Number.isFinite(params.minScore)) {
    if (entry.averageScore === null || entry.averageScore < params.minScore) {
      return false;
    }
  }

  if (typeof params.maxScore === "number" && Number.isFinite(params.maxScore)) {
    if (entry.averageScore === null || entry.averageScore > params.maxScore) {
      return false;
    }
  }

  if (params.higherBy) {
    const myScore =
      entry.myRating && !entry.myRating.isHidden ? entry.myRating.score : null;
    const partnerScore =
      entry.partnerRating && !entry.partnerRating.isHidden
        ? entry.partnerRating.score
        : null;

    if (myScore === null || partnerScore === null) {
      return false;
    }

    if (params.higherBy === "me" && !(myScore > partnerScore)) {
      return false;
    }
    if (params.higherBy === "partner" && !(partnerScore > myScore)) {
      return false;
    }
    if (params.higherBy === "tie" && myScore !== partnerScore) {
      return false;
    }
  }

  return true;
}

const isTestRuntime = Boolean(
  process.env.VITEST || process.env.NODE_ENV === "test",
);

async function fetchRoleUserIdsUncached(): Promise<{
  ownerUserId: string | null;
  partnerUserId: string | null;
}> {
  const admin = createAdminClient();
  if (!admin) {
    return { ownerUserId: null, partnerUserId: null };
  }

  const [
    { data: allowedRows, error: allowedError },
    { data: usersData, error: usersError },
  ] = await Promise.all([
    admin.from("allowed_users").select("email, role"),
    admin.auth.admin.listUsers({ page: 1, perPage: 200 }),
  ]);

  if (allowedError || !allowedRows) {
    throw new Error(
      `Failed to fetch allowed_users: ${allowedError?.message ?? "missing data"}`,
    );
  }

  if (usersError || !usersData?.users) {
    throw new Error(
      `Failed to list auth users: ${usersError?.message ?? "missing data"}`,
    );
  }

  const emailToId = new Map<string, string>();
  for (const user of usersData.users) {
    if (user.email) {
      emailToId.set(user.email.trim().toLowerCase(), user.id);
    }
  }

  const ownerEmail = allowedRows
    .find((row) => row.role === "owner")
    ?.email.trim()
    .toLowerCase();
  const partnerEmail = allowedRows
    .find((row) => row.role === "partner")
    ?.email.trim()
    .toLowerCase();

  return {
    ownerUserId: ownerEmail ? (emailToId.get(ownerEmail) ?? null) : null,
    partnerUserId: partnerEmail ? (emailToId.get(partnerEmail) ?? null) : null,
  };
}

const getCachedRoleUserIds = isTestRuntime
  ? fetchRoleUserIdsUncached
  : unstable_cache(fetchRoleUserIdsUncached, ["diary-role-user-ids"], {
      tags: ["diary-roles"],
      revalidate: 3600,
    });

/**
 * Resolves the diary owner and partner Supabase user IDs from `allowed_users`
 * and Auth Admin `listUsers()`, cached across requests outside the test
 * runtime with a 1-hour TTL and `"diary-roles"` tag.
 */
export async function resolveRoleUserIds(): Promise<{
  ownerUserId: string | null;
  partnerUserId: string | null;
}> {
  try {
    return await getCachedRoleUserIds();
  } catch {
    return { ownerUserId: null, partnerUserId: null };
  }
}

/**
 * Parses either a `YYYY-MM-DD` full date or `MM-DD` month-day string against today's
 * calendar year. Rejects impossible calendar dates such as `02-30`.
 */
export function parseReferenceDate(reference?: string): IsoDateParts | null {
  if (reference === undefined) {
    return parseIsoDate(getTodayDateString());
  }

  const trimmed = reference.trim();
  const fullDate = parseIsoDate(trimmed);
  if (fullDate) {
    return fullDate;
  }

  const monthDayMatch = MONTH_DAY_PATTERN.exec(trimmed);
  if (!monthDayMatch) {
    return null;
  }

  // Validate MM-DD against a leap year so 02-29 is accepted while invalid dates like 02-30 fail.
  const validatedMonthDay = parseIsoDate(
    `2024-${monthDayMatch[1]}-${monthDayMatch[2]}`,
  );
  if (!validatedMonthDay) {
    return null;
  }

  const todayParts = parseIsoDate(getTodayDateString());
  if (!todayParts) {
    return null;
  }

  return {
    year: todayParts.year,
    month: validatedMonthDay.month,
    day: validatedMonthDay.day,
  };
}

/**
 * Formats validated `IsoDateParts` back into a zero-padded `YYYY-MM-DD` string.
 */
export function formatReferenceParts(parts: IsoDateParts): string {
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(
    2,
    "0",
  )}-${String(parts.day).padStart(2, "0")}`;
}

/**
 * Selects entries watched on the same calendar month and day in prior years,
 * sorted most recent prior year first. Uses `parseIsoDate` to stay timezone-safe.
 */
export function selectOnThisDayEntries(
  entries: DiaryEntry[],
  referenceDate?: string,
): OnThisDayEntry[] {
  const refParts = parseReferenceDate(referenceDate);
  if (!refParts) {
    return [];
  }

  const matches: OnThisDayEntry[] = [];
  for (const entry of entries) {
    const entryParts = parseIsoDate(entry.watched_on);
    if (!entryParts) {
      continue;
    }

    if (
      entryParts.month === refParts.month &&
      entryParts.day === refParts.day &&
      entryParts.year < refParts.year
    ) {
      matches.push({
        entry,
        yearsAgo: refParts.year - entryParts.year,
      });
    }
  }

  return matches.sort(
    (a, b) =>
      b.entry.watched_on.localeCompare(a.entry.watched_on) ||
      b.entry.created_at.localeCompare(a.entry.created_at),
  );
}

interface TimelineBaseData {
  supabase: SupabaseClient<Database>;
  userId: string;
  redactedEntries: DiaryEntry[];
  slicedEntries: DiaryEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  availableYears: number[];
  availableGenres: string[];
}

function emptyTimelineResult(
  page: number,
  pageSize: number,
): TimelineEntriesResult {
  return {
    entries: [],
    totalCount: 0,
    page,
    pageSize,
    totalPages: 0,
    currentUserId: "",
    availableYears: [],
    availableGenres: [],
  };
}

async function loadTimelineBase(
  params: TimelineQueryParams,
  client?: SupabaseClient<Database>,
): Promise<TimelineBaseData | null> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(
    100,
    Math.max(1, Math.floor(params.pageSize ?? DEFAULT_PAGE_SIZE)),
  );

  const user = await getCurrentUser(client);
  if (!user) {
    return null;
  }

  const supabase = client ?? (await getRequestSupabaseClient());
  const [{ data, error }, roleIds, profiles] = await Promise.all([
    supabase
      .from("entries")
      .select(TIMELINE_ENTRY_SELECT)
      .order("watched_on", { ascending: false })
      .order("created_at", { ascending: false }),
    resolveRoleUserIds(),
    client === undefined ? getDiaryProfiles() : getDiaryProfiles(client),
  ]);

  if (error) {
    throw new Error(`Failed to load timeline entries: ${error.message}`);
  }

  const resolvedOwnerProfile =
    (roleIds.ownerUserId
      ? profiles.find((profile) => profile.id === roleIds.ownerUserId)
      : undefined) ??
    profiles.find((profile) => profile.id === user.id) ??
    profiles[0] ??
    null;

  const resolvedPartnerProfile =
    (roleIds.partnerUserId
      ? profiles.find((profile) => profile.id === roleIds.partnerUserId)
      : undefined) ??
    profiles.find(
      (profile) => profile.id !== (resolvedOwnerProfile?.id ?? user.id),
    ) ??
    null;

  const rows = (data ?? []) as unknown as RawEntryRecord[];
  // Critical privacy invariant: always redact blind partner ratings BEFORE
  // evaluating minScore, maxScore, higherBy filters, or On This Day memories.
  const redactedEntries = rows.map((row) => ({
    ...redactBlindPartnerRating(row, user.id),
    ownerUserId: roleIds.ownerUserId,
    partnerUserId: roleIds.partnerUserId,
    ownerProfile: resolvedOwnerProfile,
    partnerProfile: resolvedPartnerProfile,
  }));
  const { availableYears, availableGenres } =
    extractTimelineFacets(redactedEntries);
  const filteredEntries = redactedEntries.filter((entry) =>
    matchesTimelineFilters(entry, params),
  );

  const totalCount = filteredEntries.length;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize);
  const from = (page - 1) * pageSize;
  const slicedEntries = filteredEntries.slice(from, from + pageSize);

  return {
    supabase,
    userId: user.id,
    redactedEntries,
    slicedEntries,
    totalCount,
    page,
    pageSize,
    totalPages,
    availableYears,
    availableGenres,
  };
}

/**
 * Fetches paginated, filtered diary entries joined with movies, ratings, and profiles,
 * ordered by `watched_on desc, created_at desc` with blind-rating protection applied
 * strictly BEFORE score or comparison filtering.
 */
export async function getTimelineEntries(
  params: TimelineQueryParams = {},
  client?: SupabaseClient<Database>,
): Promise<TimelineEntriesResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(
    100,
    Math.max(1, Math.floor(params.pageSize ?? DEFAULT_PAGE_SIZE)),
  );

  const base = await loadTimelineBase(params, client);
  if (!base) {
    return emptyTimelineResult(page, pageSize);
  }

  const entries = await attachSignedMediaUrls(base.slicedEntries, base.supabase, {
    includeEntryPhotos: false,
    useServerCache: client === undefined && !isTestRuntime,
  });

  return {
    entries,
    totalCount: base.totalCount,
    page: base.page,
    pageSize: base.pageSize,
    totalPages: base.totalPages,
    currentUserId: base.userId,
    availableYears: base.availableYears,
    availableGenres: base.availableGenres,
  };
}

/**
 * Consolidated home-page loader that executes a single `entries` query (without
 * `entry_photos`), applies blind-rating redaction once, and derives both the
 * paginated/filtered timeline and prior-year "On This Day" memories with signed media.
 */
export async function getHomeDiaryData(
  params: HomeDiaryQueryParams = {},
  client?: SupabaseClient<Database>,
): Promise<HomeDiaryData> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(
    100,
    Math.max(1, Math.floor(params.pageSize ?? DEFAULT_PAGE_SIZE)),
  );

  const base = await loadTimelineBase(params, client);
  if (!base) {
    return {
      timeline: emptyTimelineResult(page, pageSize),
      onThisDayEntries: [],
    };
  }

  const refParts = parseReferenceDate(params.monthDay);
  const matchedOnThisDay = refParts
    ? selectOnThisDayEntries(
        base.redactedEntries,
        formatReferenceParts(refParts),
      )
    : [];

  const uniqueEntriesMap = new Map<string, DiaryEntry>();
  for (const entry of base.slicedEntries) {
    uniqueEntriesMap.set(entry.id, entry);
  }
  for (const item of matchedOnThisDay) {
    if (!uniqueEntriesMap.has(item.entry.id)) {
      uniqueEntriesMap.set(item.entry.id, item.entry);
    }
  }

  const signedEntries = await attachSignedMediaUrls(
    Array.from(uniqueEntriesMap.values()),
    base.supabase,
    {
      includeEntryPhotos: false,
      useServerCache: client === undefined && !isTestRuntime,
    },
  );
  const signedById = new Map(signedEntries.map((entry) => [entry.id, entry]));

  return {
    timeline: {
      entries: base.slicedEntries.map(
        (entry) => signedById.get(entry.id) ?? entry,
      ),
      totalCount: base.totalCount,
      page: base.page,
      pageSize: base.pageSize,
      totalPages: base.totalPages,
      currentUserId: base.userId,
      availableYears: base.availableYears,
      availableGenres: base.availableGenres,
    },
    onThisDayEntries: matchedOnThisDay.map((item) => ({
      entry: signedById.get(item.entry.id) ?? item.entry,
      yearsAgo: item.yearsAgo,
    })),
  };
}

async function loadDiaryProfiles(
  supabase: SupabaseClient<Database>,
  useServerCache: boolean,
): Promise<EntryProfile[]> {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, accent_color")
      .order("created_at", { ascending: true });

    if (error) {
      return [];
    }

    const profiles = (data ?? []) as EntryProfile[];
    const avatarPaths = profiles
      .map((profile) => profile.avatar_url)
      .filter((path): path is string => Boolean(path));

    if (avatarPaths.length === 0) {
      return profiles;
    }

    const signedAvatars = await getSignedMediaUrls(avatarPaths, supabase, {
      useServerCache,
    });
    return profiles.map((profile) => ({
      ...profile,
      avatarSignedUrl: profile.avatar_url
        ? (signedAvatars[profile.avatar_url] ?? null)
        : null,
    }));
  } catch {
    return [];
  }
}

const getCachedDiaryProfiles = cache(async (): Promise<EntryProfile[]> => {
  return loadDiaryProfiles(await getRequestSupabaseClient(), !isTestRuntime);
});

/**
 * Fetches all diary member profiles so UI views can display partner identity
 * before both users have submitted ratings. Default-client calls are
 * deduplicated per request via `React.cache()`.
 */
export async function getDiaryProfiles(
  client?: SupabaseClient<Database>,
): Promise<EntryProfile[]> {
  if (client === undefined) {
    return getCachedDiaryProfiles();
  }
  return loadDiaryProfiles(client, false);
}
