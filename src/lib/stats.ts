import type { SupabaseClient } from "@supabase/supabase-js";

import { parseIsoDate } from "@/lib/date";
import {
  getDiaryProfiles,
  redactBlindPartnerRating,
  type DiaryEntry,
  type EntryProfile,
  type RawEntryRecord,
} from "@/lib/entries";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import { invokeOptionalRpc, isPlainRecord } from "@/lib/supabase/rpc";
import { resolveAccentColor } from "@/lib/utils";
import type { Database, Json } from "@/types/database";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const STATS_ENTRY_SELECT = `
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

export interface MonthlyCount {
  month: string;
  label: string;
  count: number;
}

export interface BiggestDisagreement {
  entryId: string;
  title: string;
  year: number | null;
  watchedOn: string;
  ownerScore: number;
  partnerScore: number;
  absDiff: number;
}

export interface TopTogetherEntry {
  entryId: string;
  title: string;
  year: number | null;
  watchedOn: string;
  averageScore: number;
  ownerScore: number | null;
  partnerScore: number | null;
}

export interface GenreStat {
  genre: string;
  count: number;
  avgScore: number | null;
}

export interface PlaceStat {
  place: string;
  count: number;
}

export interface DiaryStats {
  totalMovies: number;
  totalRuntimeMin: number;
  moviesPerMonth: MonthlyCount[];
  ownerAvg: number | null;
  partnerAvg: number | null;
  combinedAvg: number | null;
  tasteMatchPct: number | null;
  biggestDisagreements: BiggestDisagreement[];
  top10Together: TopTogetherEntry[];
  favoriteGenres: GenreStat[];
  topPlaces: PlaceStat[];
}

export interface DiaryStatsData {
  currentUserId: string;
  partnerId: string | null;
  ownerName: string;
  partnerName: string;
  ownerAccentColor: string;
  partnerAccentColor: string;
  availableYears: number[];
  year: number | null;
  stats: DiaryStats;
}

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function averageOrNull(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  return roundToTwo(total / values.length);
}

function getVisibleUserScore(entry: DiaryEntry, userId: string): number | null {
  for (const rating of entry.ratings) {
    if (
      rating.user_id === userId &&
      !rating.isHidden &&
      rating.score !== null &&
      rating.score !== undefined &&
      Number.isFinite(rating.score)
    ) {
      return rating.score;
    }
  }
  return null;
}

function getVisibleEntryAverage(entry: DiaryEntry): number | null {
  const visibleScores = entry.ratings
    .filter(
      (rating) =>
        !rating.isHidden &&
        rating.score !== null &&
        rating.score !== undefined &&
        Number.isFinite(rating.score),
    )
    .map((rating) => rating.score as number);

  return averageOrNull(visibleScores);
}

/**
 * Formats a total runtime in minutes as a human-readable hours/minutes label (e.g. `14h 25m`).
 */
export function formatTotalRuntime(totalMinutes: number): string {
  const safeMinutes =
    Number.isFinite(totalMinutes) && totalMinutes > 0
      ? Math.round(totalMinutes)
      : 0;
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  if (hours === 0) {
    return `${minutes}m`;
  }
  return `${hours}h ${minutes}m`;
}

/**
 * Aggregates diary statistics for `entries` from `ownerId` and optional `partnerId`.
 *
 * Blind-rating safety: only ratings where `!rating.isHidden && rating.score !== null`
 * are ever included in averages, taste match, disagreements, top rankings, or genre scores.
 *
 * `combinedAvg` is the mean of per-entry visible score averages (rounded to 2 decimals),
 * or `null` when no visible ratings exist.
 */
export function computeStats(
  entries: DiaryEntry[],
  ownerId: string,
  partnerId?: string | null,
): DiaryStats {
  const totalMovies = entries.length;
  let totalRuntimeMin = 0;

  const monthBuckets = new Map<string, MonthlyCount>();
  const ownerScores: number[] = [];
  const partnerScores: number[] = [];
  const entryAverages: number[] = [];

  let bothRatedCount = 0;
  let tasteMatchCount = 0;

  const disagreements: BiggestDisagreement[] = [];
  const ratedEntries: TopTogetherEntry[] = [];

  const genreMap = new Map<
    string,
    { genre: string; count: number; scores: number[] }
  >();
  const placeMap = new Map<string, { place: string; count: number }>();

  for (const entry of entries) {
    const runtime = entry.movie.runtime_min;
    if (
      typeof runtime === "number" &&
      Number.isFinite(runtime) &&
      runtime > 0
    ) {
      totalRuntimeMin += runtime;
    }

    const dateParts = parseIsoDate(entry.watched_on);
    if (dateParts) {
      const monthKey = `${String(dateParts.year).padStart(4, "0")}-${String(
        dateParts.month,
      ).padStart(2, "0")}`;
      const existingMonth = monthBuckets.get(monthKey);
      if (existingMonth) {
        existingMonth.count += 1;
      } else {
        monthBuckets.set(monthKey, {
          month: monthKey,
          label: `${SHORT_MONTHS[dateParts.month - 1]} ${dateParts.year}`,
          count: 1,
        });
      }
    }

    const ownerScore = getVisibleUserScore(entry, ownerId);
    const partnerScore = partnerId
      ? getVisibleUserScore(entry, partnerId)
      : null;

    if (ownerScore !== null) {
      ownerScores.push(ownerScore);
    }
    if (partnerScore !== null) {
      partnerScores.push(partnerScore);
    }

    const entryAvg = getVisibleEntryAverage(entry);
    if (entryAvg !== null) {
      entryAverages.push(entryAvg);
      ratedEntries.push({
        entryId: entry.id,
        title: entry.movie.title,
        year: entry.movie.year,
        watchedOn: entry.watched_on,
        averageScore: entryAvg,
        ownerScore,
        partnerScore,
      });
    }

    if (ownerScore !== null && partnerScore !== null) {
      bothRatedCount += 1;
      const absDiff = roundToTwo(Math.abs(ownerScore - partnerScore));
      if (absDiff <= 1.0) {
        tasteMatchCount += 1;
      }
      if (absDiff > 0) {
        disagreements.push({
          entryId: entry.id,
          title: entry.movie.title,
          year: entry.movie.year,
          watchedOn: entry.watched_on,
          ownerScore,
          partnerScore,
          absDiff,
        });
      }
    }

    const seenGenresForEntry = new Set<string>();
    for (const rawGenre of entry.movie.genres ?? []) {
      const trimmed = rawGenre.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seenGenresForEntry.has(key)) continue;
      seenGenresForEntry.add(key);

      const existingGenre = genreMap.get(key);
      if (existingGenre) {
        existingGenre.count += 1;
        if (entryAvg !== null) {
          existingGenre.scores.push(entryAvg);
        }
      } else {
        genreMap.set(key, {
          genre: trimmed,
          count: 1,
          scores: entryAvg !== null ? [entryAvg] : [],
        });
      }
    }

    const trimmedPlace = entry.watched_where?.trim();
    if (trimmedPlace) {
      const placeKey = trimmedPlace.toLowerCase();
      const existingPlace = placeMap.get(placeKey);
      if (existingPlace) {
        existingPlace.count += 1;
      } else {
        placeMap.set(placeKey, { place: trimmedPlace, count: 1 });
      }
    }
  }

  const moviesPerMonth = Array.from(monthBuckets.values()).sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  const biggestDisagreements = disagreements
    .sort(
      (a, b) => b.absDiff - a.absDiff || b.watchedOn.localeCompare(a.watchedOn),
    )
    .slice(0, 5);

  const top10Together = ratedEntries
    .sort(
      (a, b) =>
        b.averageScore - a.averageScore ||
        b.watchedOn.localeCompare(a.watchedOn),
    )
    .slice(0, 10);

  const favoriteGenres: GenreStat[] = Array.from(genreMap.values())
    .map((item) => ({
      genre: item.genre,
      count: item.count,
      avgScore: averageOrNull(item.scores),
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        (b.avgScore ?? -1) - (a.avgScore ?? -1) ||
        a.genre.localeCompare(b.genre),
    );

  const topPlaces: PlaceStat[] = Array.from(placeMap.values()).sort(
    (a, b) => b.count - a.count || a.place.localeCompare(b.place),
  );

  return {
    totalMovies,
    totalRuntimeMin,
    moviesPerMonth,
    ownerAvg: averageOrNull(ownerScores),
    partnerAvg: averageOrNull(partnerScores),
    combinedAvg: averageOrNull(entryAverages),
    tasteMatchPct:
      bothRatedCount > 0
        ? Math.round((tasteMatchCount / bothRatedCount) * 100)
        : null,
    biggestDisagreements,
    top10Together,
    favoriteGenres,
    topPlaces,
  };
}

function findProfileFromEntries(
  entries: DiaryEntry[],
  targetUserId: string,
): EntryProfile | null {
  for (const entry of entries) {
    for (const rating of entry.ratings) {
      if (rating.user_id === targetUserId && rating.profile) {
        return rating.profile;
      }
    }
  }
  return null;
}

function findPartnerInfoFromEntries(
  entries: DiaryEntry[],
  ownerId: string,
): { partnerId: string | null; partnerProfile: EntryProfile | null } {
  for (const entry of entries) {
    for (const rating of entry.ratings) {
      if (rating.user_id !== ownerId) {
        return {
          partnerId: rating.user_id,
          partnerProfile: rating.profile,
        };
      }
    }
  }
  for (const entry of entries) {
    if (entry.created_by && entry.created_by !== ownerId) {
      return { partnerId: entry.created_by, partnerProfile: null };
    }
  }
  return { partnerId: null, partnerProfile: null };
}

function nullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function mapJsonRecords<T>(
  values: unknown[],
  mapper: (record: Record<string, unknown>) => T,
): T[] {
  const result: T[] = [];
  for (const value of values) {
    if (isPlainRecord(value)) {
      result.push(mapper(value));
    }
  }
  return result;
}

interface ParsedStatsSummaryRpcPayload {
  availableYears: number[];
  partnerId: string | null;
  stats: DiaryStats;
}

function parseStatsSummaryRpcPayload(
  raw: Json,
): ParsedStatsSummaryRpcPayload | null {
  if (!isPlainRecord(raw)) {
    return null;
  }

  const statsRaw = isPlainRecord(raw.stats) ? raw.stats : raw;
  if (
    typeof statsRaw.totalMovies !== "number" ||
    typeof statsRaw.totalRuntimeMin !== "number" ||
    !Array.isArray(statsRaw.moviesPerMonth) ||
    !Array.isArray(statsRaw.biggestDisagreements) ||
    !Array.isArray(statsRaw.top10Together) ||
    !Array.isArray(statsRaw.favoriteGenres) ||
    !Array.isArray(statsRaw.topPlaces)
  ) {
    return null;
  }

  const availableYears = Array.isArray(raw.availableYears)
    ? raw.availableYears.filter(
        (y): y is number => typeof y === "number" && Number.isFinite(y),
      )
    : [];

  const partnerId =
    typeof raw.partnerId === "string" && raw.partnerId.length > 0
      ? raw.partnerId
      : null;

  // Pick strictly the exact DiaryStats contract keys so extraneous fields never leak.
  const moviesPerMonth = mapJsonRecords<MonthlyCount>(
    statsRaw.moviesPerMonth,
    (item) => ({
      month: String(item.month ?? ""),
      label: String(item.label ?? ""),
      count: Number(item.count ?? 0),
    }),
  );

  const biggestDisagreements = mapJsonRecords<BiggestDisagreement>(
    statsRaw.biggestDisagreements,
    (item) => ({
      entryId: String(item.entryId ?? ""),
      title: String(item.title ?? ""),
      year: nullableNumber(item.year),
      watchedOn: String(item.watchedOn ?? ""),
      ownerScore: Number(item.ownerScore ?? 0),
      partnerScore: Number(item.partnerScore ?? 0),
      absDiff: Number(item.absDiff ?? 0),
    }),
  );

  const top10Together = mapJsonRecords<TopTogetherEntry>(
    statsRaw.top10Together,
    (item) => ({
      entryId: String(item.entryId ?? ""),
      title: String(item.title ?? ""),
      year: nullableNumber(item.year),
      watchedOn: String(item.watchedOn ?? ""),
      averageScore: Number(item.averageScore ?? 0),
      ownerScore: nullableNumber(item.ownerScore),
      partnerScore: nullableNumber(item.partnerScore),
    }),
  );

  const favoriteGenres = mapJsonRecords<GenreStat>(
    statsRaw.favoriteGenres,
    (item) => ({
      genre: String(item.genre ?? ""),
      count: Number(item.count ?? 0),
      avgScore: nullableNumber(item.avgScore),
    }),
  );

  const topPlaces = mapJsonRecords<PlaceStat>(statsRaw.topPlaces, (item) => ({
    place: String(item.place ?? ""),
    count: Number(item.count ?? 0),
  }));

  const stats: DiaryStats = {
    totalMovies: statsRaw.totalMovies,
    totalRuntimeMin: statsRaw.totalRuntimeMin,
    moviesPerMonth,
    ownerAvg: nullableNumber(statsRaw.ownerAvg),
    partnerAvg: nullableNumber(statsRaw.partnerAvg),
    combinedAvg: nullableNumber(statsRaw.combinedAvg),
    tasteMatchPct: nullableNumber(statsRaw.tasteMatchPct),
    biggestDisagreements,
    top10Together,
    favoriteGenres,
    topPlaces,
  };

  return {
    availableYears,
    partnerId,
    stats,
  };
}

function resolvePartnerIdentity(
  userId: string,
  profiles: EntryProfile[],
  entriesForFallback: DiaryEntry[],
  hintedPartnerId?: string | null,
): { partnerId: string | null; partnerProfile: EntryProfile | null } {
  const profilePartner =
    (hintedPartnerId
      ? profiles.find((profile) => profile.id === hintedPartnerId)
      : undefined) ?? profiles.find((profile) => profile.id !== userId);
  const fallbackPartner = findPartnerInfoFromEntries(
    entriesForFallback,
    userId,
  );
  const partnerProfile = profilePartner ?? fallbackPartner.partnerProfile;
  const partnerId =
    partnerProfile?.id ?? hintedPartnerId ?? fallbackPartner.partnerId ?? null;
  return { partnerId, partnerProfile };
}

function buildDiaryStatsData(options: {
  userId: string;
  profiles: EntryProfile[];
  availableYears: number[];
  year: number | null;
  stats: DiaryStats;
  hintedPartnerId?: string | null;
  entriesForProfileFallback?: DiaryEntry[];
}): DiaryStatsData {
  const {
    userId,
    profiles,
    availableYears,
    year,
    stats,
    hintedPartnerId,
    entriesForProfileFallback = [],
  } = options;

  const ownerProfile =
    profiles.find((profile) => profile.id === userId) ??
    findProfileFromEntries(entriesForProfileFallback, userId);

  const { partnerId, partnerProfile } = resolvePartnerIdentity(
    userId,
    profiles,
    entriesForProfileFallback,
    hintedPartnerId,
  );

  return {
    currentUserId: userId,
    partnerId,
    ownerName: ownerProfile?.display_name?.trim() || "You",
    partnerName: partnerProfile?.display_name?.trim() || "Partner",
    ownerAccentColor: resolveAccentColor(ownerProfile?.accent_color, "#a84b2f"),
    partnerAccentColor: resolveAccentColor(
      partnerProfile?.accent_color,
      "#4A7C7C",
    ),
    availableYears,
    year,
    stats,
  };
}

async function fetchRedactedEntries(
  supabase: SupabaseClient<Database>,
  userId: string,
  year: number | null,
): Promise<DiaryEntry[]> {
  let query = supabase.from("entries").select(STATS_ENTRY_SELECT);

  if (year !== null) {
    const yearPrefix = String(year).padStart(4, "0");
    query = query
      .gte("watched_on", `${yearPrefix}-01-01`)
      .lte("watched_on", `${yearPrefix}-12-31`);
  }

  const { data, error } = await query
    .order("watched_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to load diary stats: ${error.message}`);
  }

  const rawRows = (data ?? []) as unknown as RawEntryRecord[];
  const redacted = rawRows.map((row) => redactBlindPartnerRating(row, userId));
  return year !== null
    ? redacted.filter((entry) => parseIsoDate(entry.watched_on)?.year === year)
    : redacted;
}

async function computeFallbackStatsAndEntries(
  supabase: SupabaseClient<Database>,
  userId: string,
  profiles: EntryProfile[],
  normalizedYear: number | null,
): Promise<StatsAndScopedEntries> {
  const allEntries = await fetchRedactedEntries(supabase, userId, null);

  const yearSet = new Set<number>();
  for (const entry of allEntries) {
    const parts = parseIsoDate(entry.watched_on);
    if (parts) {
      yearSet.add(parts.year);
    }
  }
  const availableYears = Array.from(yearSet).sort((a, b) => b - a);

  const scopedEntries =
    normalizedYear !== null
      ? allEntries.filter(
          (entry) => parseIsoDate(entry.watched_on)?.year === normalizedYear,
        )
      : allEntries;

  const { partnerId } = resolvePartnerIdentity(userId, profiles, allEntries);
  const statsData = buildDiaryStatsData({
    userId,
    profiles,
    availableYears,
    year: normalizedYear,
    stats: computeStats(scopedEntries, userId, partnerId),
    hintedPartnerId: partnerId,
    entriesForProfileFallback: allEntries,
  });

  return {
    statsData,
    scopedEntries,
    supabase,
  };
}

export interface StatsAndScopedEntries {
  statsData: DiaryStatsData;
  scopedEntries: DiaryEntry[];
  supabase: SupabaseClient<Database>;
}

interface StatsLoadContext {
  userId: string;
  supabase: SupabaseClient<Database>;
  normalizedYear: number | null;
  profiles: EntryProfile[];
  parsedRpc: ParsedStatsSummaryRpcPayload | null;
}

async function loadStatsContext(
  year?: number,
  client?: SupabaseClient<Database>,
): Promise<StatsLoadContext | null> {
  const user = await getCurrentUser(client);
  if (!user) {
    return null;
  }

  const supabase = client ?? (await getRequestSupabaseClient());
  const normalizedYear =
    typeof year === "number" && Number.isFinite(year) ? year : null;

  const [rpcOutcome, profiles] = await Promise.all([
    invokeOptionalRpc(supabase, "get_diary_stats_summary", {
      p_year: normalizedYear,
      p_partner_id: null,
    }),
    getDiaryProfiles(client),
  ]);

  if (rpcOutcome.status === "error") {
    throw new Error(`Failed to load diary stats: ${rpcOutcome.message}`);
  }

  const parsedRpc =
    rpcOutcome.status === "ok"
      ? parseStatsSummaryRpcPayload(rpcOutcome.data)
      : null;

  return {
    userId: user.id,
    supabase,
    normalizedYear,
    profiles,
    parsedRpc,
  };
}

/**
 * Shared loader for `/recap/[year]` that uses `get_diary_stats_summary` RPC
 * when available and scopes entry fetching strictly to `year`, falling back
 * transparently to full-table TypeScript computation when the RPC is absent.
 */
export async function loadStatsAndScopedEntries(
  year?: number,
  client?: SupabaseClient<Database>,
): Promise<StatsAndScopedEntries | null> {
  const ctx = await loadStatsContext(year, client);
  if (!ctx) {
    return null;
  }

  const { userId, supabase, normalizedYear, profiles, parsedRpc } = ctx;

  if (parsedRpc) {
    const scopedEntries = await fetchRedactedEntries(
      supabase,
      userId,
      normalizedYear,
    );
    const statsData = buildDiaryStatsData({
      userId,
      profiles,
      availableYears: parsedRpc.availableYears,
      year: normalizedYear,
      stats: parsedRpc.stats,
      hintedPartnerId: parsedRpc.partnerId,
      entriesForProfileFallback: scopedEntries,
    });

    return {
      statsData,
      scopedEntries,
      supabase,
    };
  }

  return computeFallbackStatsAndEntries(
    supabase,
    userId,
    profiles,
    normalizedYear,
  );
}

/**
 * Server loader for `/stats`.
 * Uses `get_diary_stats_summary` RPC + `getDiaryProfiles` (avoiding full-table
 * `entries` downloads when the RPC is present), with Cloud-safe fallback to
 * TypeScript `computeStats`.
 */
export async function getDiaryStatsData(
  year?: number,
  client?: SupabaseClient<Database>,
): Promise<DiaryStatsData | null> {
  const ctx = await loadStatsContext(year, client);
  if (!ctx) {
    return null;
  }

  const { userId, supabase, normalizedYear, profiles, parsedRpc } = ctx;

  if (parsedRpc) {
    return buildDiaryStatsData({
      userId,
      profiles,
      availableYears: parsedRpc.availableYears,
      year: normalizedYear,
      stats: parsedRpc.stats,
      hintedPartnerId: parsedRpc.partnerId,
    });
  }

  const fallback = await computeFallbackStatsAndEntries(
    supabase,
    userId,
    profiles,
    normalizedYear,
  );
  return fallback.statsData;
}
