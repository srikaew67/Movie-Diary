import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { getTmdbPosterUrl } from "@/lib/tmdb";
import type { Database, Movie } from "@/types/database";

export { getTmdbPosterUrl };

export interface EntryProfile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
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
}

export interface TimelineQueryParams {
  page?: number;
  pageSize?: number;
  q?: string;
  year?: number;
  genre?: string;
  minScore?: number;
  maxScore?: number;
  higherBy?: "me" | "partner" | "tie";
}

export interface TimelineEntriesResult {
  entries: DiaryEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  currentUserId: string;
}

const DEFAULT_PAGE_SIZE = 20;
const uuidSchema = z.string().uuid();

const ENTRY_SELECT = `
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
    title,
    original_title,
    year,
    runtime_min,
    genres,
    overview,
    poster_path,
    poster_storage_path,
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
  const shouldRedactPartner = entry.blind_rating === true && !hasCurrentUserRated;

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
  };
}

/**
 * Fetches a single diary entry by ID with joined movie, ratings, and profiles,
 * applying server-side blind-rating redaction for the current authenticated user.
 */
export async function getEntryById(
  entryId: string,
  client?: SupabaseClient<Database>,
): Promise<DiaryEntry | null> {
  if (!uuidSchema.safeParse(entryId).success) {
    return null;
  }

  const supabase = client ?? (await createClient());
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data, error } = await supabase
    .from("entries")
    .select(ENTRY_SELECT)
    .eq("id", entryId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch entry: ${error.message}`);
  }

  if (!data) {
    return null;
  }

  return redactBlindPartnerRating(data as unknown as RawEntryRecord, user.id);
}

/**
 * Fetches paginated diary entries joined with movies, ratings, and profiles,
 * ordered by `watched_on desc, created_at desc` with blind-rating protection applied.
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

  const supabase = client ?? (await createClient());
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      entries: [],
      totalCount: 0,
      page,
      pageSize,
      totalPages: 0,
      currentUserId: "",
    };
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count, error } = await supabase
    .from("entries")
    .select(ENTRY_SELECT, { count: "exact" })
    .order("watched_on", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    throw new Error(`Failed to load timeline entries: ${error.message}`);
  }

  const rows = (data ?? []) as unknown as RawEntryRecord[];
  const entries = rows.map((row) => redactBlindPartnerRating(row, user.id));
  const totalCount = count ?? entries.length;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize);

  return {
    entries,
    totalCount,
    page,
    pageSize,
    totalPages,
    currentUserId: user.id,
  };
}

/**
 * Fetches all diary member profiles so UI views can display partner identity
 * before both users have submitted ratings.
 */
export async function getDiaryProfiles(
  client?: SupabaseClient<Database>,
): Promise<EntryProfile[]> {
  const supabase = client ?? (await createClient());
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, accent_color")
    .order("created_at", { ascending: true });

  if (error) {
    return [];
  }

  return (data ?? []) as EntryProfile[];
}
