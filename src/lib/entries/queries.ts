import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { getSignedMediaUrls } from "@/lib/storage";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import { invokeOptionalRpc, isPlainRecord } from "@/lib/supabase/rpc";
import type { Database, Json, Movie } from "@/types/database";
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
  EntryProfile,
  HomeDiaryData,
  HomeDiaryQueryParams,
  OnThisDayEntry,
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

interface ParticipantContext {
  ownerUserId: string | null;
  partnerUserId: string | null;
  ownerProfile: EntryProfile | null;
  partnerProfile: EntryProfile | null;
}

function resolveParticipantContext(
  userId: string,
  roleIds: { ownerUserId: string | null; partnerUserId: string | null },
  profiles: EntryProfile[],
): ParticipantContext {
  const ownerProfile =
    (roleIds.ownerUserId
      ? profiles.find((profile) => profile.id === roleIds.ownerUserId)
      : undefined) ??
    profiles.find((profile) => profile.id === userId) ??
    profiles[0] ??
    null;

  const partnerProfile =
    (roleIds.partnerUserId
      ? profiles.find((profile) => profile.id === roleIds.partnerUserId)
      : undefined) ??
    profiles.find(
      (profile) => profile.id !== (ownerProfile?.id ?? userId),
    ) ??
    null;

  return {
    ownerUserId: roleIds.ownerUserId,
    partnerUserId: roleIds.partnerUserId,
    ownerProfile,
    partnerProfile,
  };
}

function attachParticipantContext(
  entry: DiaryEntry,
  participants: ParticipantContext,
): DiaryEntry {
  return {
    ...entry,
    ownerUserId: participants.ownerUserId,
    partnerUserId: participants.partnerUserId,
    ownerProfile: participants.ownerProfile,
    partnerProfile: participants.partnerProfile,
  };
}

function normalizeRpcRating(raw: unknown): DiaryRatingView | null {
  if (!isPlainRecord(raw)) {
    return null;
  }
  const isHidden = Boolean(raw.isHidden);
  const profileRaw = isPlainRecord(raw.profile) ? raw.profile : null;
  const profile: EntryProfile | null = profileRaw
    ? {
        id: String(profileRaw.id ?? ""),
        display_name:
          typeof profileRaw.display_name === "string"
            ? profileRaw.display_name
            : null,
        avatar_url:
          typeof profileRaw.avatar_url === "string"
            ? profileRaw.avatar_url
            : null,
        accent_color:
          typeof profileRaw.accent_color === "string"
            ? profileRaw.accent_color
            : null,
      }
    : null;

  return {
    id: String(raw.id ?? ""),
    entry_id: String(raw.entry_id ?? ""),
    user_id: String(raw.user_id ?? ""),
    score:
      isHidden || raw.score === null || raw.score === undefined
        ? null
        : Number(raw.score),
    note: isHidden ? null : typeof raw.note === "string" ? raw.note : null,
    updated_at: String(raw.updated_at ?? ""),
    profile,
    isHidden,
  };
}

function normalizeRpcEntry(raw: unknown): DiaryEntry | null {
  if (!isPlainRecord(raw) || !isPlainRecord(raw.movie)) {
    return null;
  }

  const ratingsRaw = Array.isArray(raw.ratings) ? raw.ratings : [];
  const ratings = ratingsRaw
    .map(normalizeRpcRating)
    .filter((rating): rating is DiaryRatingView => rating !== null);

  return {
    id: String(raw.id ?? ""),
    movie_id: String(raw.movie_id ?? ""),
    watched_on: String(raw.watched_on ?? ""),
    watched_where:
      typeof raw.watched_where === "string" ? raw.watched_where : null,
    occasion: typeof raw.occasion === "string" ? raw.occasion : null,
    shared_note: typeof raw.shared_note === "string" ? raw.shared_note : null,
    blind_rating: Boolean(raw.blind_rating),
    created_by: String(raw.created_by ?? ""),
    created_at: String(raw.created_at ?? ""),
    updated_at: String(raw.updated_at ?? ""),
    movie: raw.movie as unknown as Movie,
    myRating: normalizeRpcRating(raw.myRating),
    partnerRating: normalizeRpcRating(raw.partnerRating),
    ratings,
    averageScore:
      raw.averageScore === null || raw.averageScore === undefined
        ? null
        : Number(raw.averageScore),
    scoreDifference:
      raw.scoreDifference === null || raw.scoreDifference === undefined
        ? null
        : Number(raw.scoreDifference),
    photos: Array.isArray(raw.photos) ? (raw.photos as DiaryEntry["photos"]) : [],
    posterSignedUrl: null,
  };
}

interface ParsedTimelineRpcPayload {
  entries: DiaryEntry[];
  onThisDayEntries: OnThisDayEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  availableYears: number[];
  availableGenres: string[];
}

function parseTimelineRpcPayload(
  raw: Json,
  fallbackPage: number,
  fallbackPageSize: number,
): ParsedTimelineRpcPayload | null {
  if (!isPlainRecord(raw)) {
    return null;
  }
  if (
    !Array.isArray(raw.entries) ||
    typeof raw.totalCount !== "number" ||
    !Array.isArray(raw.availableYears) ||
    !Array.isArray(raw.availableGenres)
  ) {
    return null;
  }

  const entries: DiaryEntry[] = [];
  for (const item of raw.entries) {
    const normalized = normalizeRpcEntry(item);
    if (!normalized) {
      return null;
    }
    entries.push(normalized);
  }

  const rawOtd = Array.isArray(raw.onThisDayEntries)
    ? raw.onThisDayEntries
    : Array.isArray(raw.onThisDay)
      ? raw.onThisDay
      : [];

  const onThisDayEntries: OnThisDayEntry[] = [];
  for (const item of rawOtd) {
    if (!isPlainRecord(item) || typeof item.yearsAgo !== "number") {
      continue;
    }
    const normalized = normalizeRpcEntry(item.entry);
    if (normalized && item.yearsAgo > 0) {
      onThisDayEntries.push({
        entry: normalized,
        yearsAgo: item.yearsAgo,
      });
    }
  }

  const totalCount = raw.totalCount;
  const page = typeof raw.page === "number" ? raw.page : fallbackPage;
  const pageSize =
    typeof raw.pageSize === "number" ? raw.pageSize : fallbackPageSize;
  const totalPages =
    typeof raw.totalPages === "number"
      ? raw.totalPages
      : totalCount === 0
        ? 0
        : Math.ceil(totalCount / pageSize);

  return {
    entries,
    onThisDayEntries,
    totalCount,
    page,
    pageSize,
    totalPages,
    availableYears: raw.availableYears.filter(
      (y): y is number => typeof y === "number" && Number.isFinite(y),
    ),
    availableGenres: raw.availableGenres.filter(
      (g): g is string => typeof g === "string",
    ),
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
    if (entry.myRating?.profile?.avatar_url) {
      pathsToSign.push(entry.myRating.profile.avatar_url);
    }
    if (entry.partnerRating?.profile?.avatar_url) {
      pathsToSign.push(entry.partnerRating.profile.avatar_url);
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

async function loadHomeOrTimelineData(
  params: HomeDiaryQueryParams,
  options: { includeOnThisDay: boolean },
  client?: SupabaseClient<Database>,
): Promise<HomeDiaryData> {
  const { page, pageSize } = normalizePagination(params);

  const user = await getCurrentUser(client);
  if (!user) {
    return {
      timeline: emptyTimelineResult(page, pageSize),
      onThisDayEntries: [],
    };
  }

  const supabase = client ?? (await getRequestSupabaseClient());
  const refParts = options.includeOnThisDay
    ? parseReferenceDate(params.monthDay)
    : null;
  const resolvedMonthDay = refParts ? formatReferenceParts(refParts) : null;

  const [rpcOutcome, roleIds, profiles] = await Promise.all([
    invokeOptionalRpc(supabase, "get_timeline_page_data", {
      p_q: params.q?.trim() || null,
      p_year:
        typeof params.year === "number" && Number.isFinite(params.year)
          ? params.year
          : null,
      p_genre: params.genre?.trim() || null,
      p_min_score:
        typeof params.minScore === "number" && Number.isFinite(params.minScore)
          ? params.minScore
          : null,
      p_max_score:
        typeof params.maxScore === "number" && Number.isFinite(params.maxScore)
          ? params.maxScore
          : null,
      p_page: page,
      p_page_size: pageSize,
      p_month_day: resolvedMonthDay,
    }),
    resolveRoleUserIds(),
    client === undefined ? getDiaryProfiles() : getDiaryProfiles(client),
  ]);

  if (rpcOutcome.status === "error") {
    throw new Error(`Failed to load timeline entries: ${rpcOutcome.message}`);
  }

  const participants = resolveParticipantContext(user.id, roleIds, profiles);
  const parsedRpc =
    rpcOutcome.status === "ok"
      ? parseTimelineRpcPayload(rpcOutcome.data, page, pageSize)
      : null;

  let slicedEntries: DiaryEntry[];
  let matchedOnThisDay: OnThisDayEntry[];
  let totalCount: number;
  let resolvedPage: number;
  let resolvedPageSize: number;
  let totalPages: number;
  let availableYears: number[];
  let availableGenres: string[];

  if (parsedRpc) {
    slicedEntries = parsedRpc.entries.map((entry) =>
      attachParticipantContext(entry, participants),
    );
    matchedOnThisDay = options.includeOnThisDay
      ? parsedRpc.onThisDayEntries.map((item) => ({
          entry: attachParticipantContext(item.entry, participants),
          yearsAgo: item.yearsAgo,
        }))
      : [];
    totalCount = parsedRpc.totalCount;
    resolvedPage = parsedRpc.page;
    resolvedPageSize = parsedRpc.pageSize;
    totalPages = parsedRpc.totalPages;
    availableYears = parsedRpc.availableYears;
    availableGenres = parsedRpc.availableGenres;
  } else {
    const { data, error } = await supabase
      .from("entries")
      .select(TIMELINE_ENTRY_SELECT)
      .order("watched_on", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(`Failed to load timeline entries: ${error.message}`);
    }

    const rows = (data ?? []) as unknown as RawEntryRecord[];
    // Critical privacy invariant: always redact blind partner ratings BEFORE
    // evaluating minScore, maxScore filters, or On This Day memories.
    const redactedEntries = rows.map((row) =>
      attachParticipantContext(
        redactBlindPartnerRating(row, user.id),
        participants,
      ),
    );
    const facets = extractTimelineFacets(redactedEntries);
    availableYears = facets.availableYears;
    availableGenres = facets.availableGenres;

    const filteredEntries = redactedEntries.filter((entry) =>
      matchesTimelineFilters(entry, params),
    );
    totalCount = filteredEntries.length;
    resolvedPage = page;
    resolvedPageSize = pageSize;
    totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize);
    const from = (page - 1) * pageSize;
    slicedEntries = filteredEntries.slice(from, from + pageSize);

    matchedOnThisDay =
      options.includeOnThisDay && resolvedMonthDay
        ? selectOnThisDayEntries(redactedEntries, resolvedMonthDay)
        : [];
  }

  const uniqueEntriesMap = new Map<string, DiaryEntry>();
  for (const entry of slicedEntries) {
    uniqueEntriesMap.set(entry.id, entry);
  }
  for (const item of matchedOnThisDay) {
    if (!uniqueEntriesMap.has(item.entry.id)) {
      uniqueEntriesMap.set(item.entry.id, item.entry);
    }
  }

  const signedEntries = await attachSignedMediaUrls(
    Array.from(uniqueEntriesMap.values()),
    supabase,
    {
      includeEntryPhotos: false,
      useServerCache: client === undefined && !isTestRuntime,
    },
  );
  const signedById = new Map(signedEntries.map((entry) => [entry.id, entry]));

  return {
    timeline: {
      entries: slicedEntries.map(
        (entry) => signedById.get(entry.id) ?? entry,
      ),
      totalCount,
      page: resolvedPage,
      pageSize: resolvedPageSize,
      totalPages,
      currentUserId: user.id,
      availableYears,
      availableGenres,
    },
    onThisDayEntries: matchedOnThisDay.map((item) => ({
      entry: signedById.get(item.entry.id) ?? item.entry,
      yearsAgo: item.yearsAgo,
    })),
  };
}

/**
 * Fetches paginated, filtered diary entries joined with movies, ratings, and profiles,
 * ordered by `watched_on desc, created_at desc` with blind-rating protection applied
 * strictly BEFORE score or comparison filtering. Uses `get_timeline_page_data` RPC
 * with transparent Cloud-safe fallback when the RPC is absent.
 */
export async function getTimelineEntries(
  params: TimelineQueryParams = {},
  client?: SupabaseClient<Database>,
): Promise<TimelineEntriesResult> {
  const result = await loadHomeOrTimelineData(
    params,
    { includeOnThisDay: false },
    client,
  );
  return result.timeline;
}

/**
 * Consolidated home-page loader that fetches both the paginated/filtered timeline
 * and prior-year "On This Day" memories via `get_timeline_page_data` RPC (with
 * Cloud-safe fallback to a single `entries` query), signing media only for returned items.
 */
export async function getHomeDiaryData(
  params: HomeDiaryQueryParams = {},
  client?: SupabaseClient<Database>,
): Promise<HomeDiaryData> {
  return loadHomeOrTimelineData(params, { includeOnThisDay: true }, client);
}
