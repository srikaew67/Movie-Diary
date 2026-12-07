import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { getSignedMediaUrls } from "@/lib/storage";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import type { Database } from "@/types/database";
import { extractTimelineFacets, matchesTimelineFilters } from "./filters";
import {
  formatReferenceParts,
  parseReferenceDate,
  selectOnThisDayEntries,
} from "./on-this-day";
import {
  getDiaryProfiles,
  isTestRuntime,
  resolveRoleUserIds,
} from "./profiles";
import { redactBlindPartnerRating } from "./redaction";
import type {
  DiaryEntry,
  DiaryRatingView,
  HomeDiaryData,
  HomeDiaryQueryParams,
  RawEntryRecord,
  TimelineEntriesResult,
  TimelineQueryParams,
} from "./types";

const DEFAULT_PAGE_SIZE = 20;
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

function normalizePagination(params: TimelineQueryParams): {
  page: number;
  pageSize: number;
} {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(
    100,
    Math.max(1, Math.floor(params.pageSize ?? DEFAULT_PAGE_SIZE)),
  );
  return { page, pageSize };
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
  const { page, pageSize } = normalizePagination(params);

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
  // evaluating minScore, maxScore filters, or On This Day memories.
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
  const { page, pageSize } = normalizePagination(params);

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
  const { page, pageSize } = normalizePagination(params);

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
