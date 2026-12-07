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
import { resolveAccentColor } from "@/lib/utils";
import type { Database } from "@/types/database";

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
    if (typeof runtime === "number" && Number.isFinite(runtime) && runtime > 0) {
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

export interface StatsAndScopedEntries {
  statsData: DiaryStatsData;
  scopedEntries: DiaryEntry[];
  supabase: SupabaseClient<Database>;
}

/**
 * Shared loader for `/stats` and `/recap/[year]` that fetches entries once,
 * applies blind-rating redaction, resolves participant identities, computes stats,
 * and returns both `statsData` and the year-scoped `DiaryEntry[]`.
 */
export async function loadStatsAndScopedEntries(
  year?: number,
  client?: SupabaseClient<Database>,
): Promise<StatsAndScopedEntries | null> {
  const user = await getCurrentUser(client);
  if (!user) {
    return null;
  }

  const supabase = client ?? (await getRequestSupabaseClient());
  const [entriesResult, profiles] = await Promise.all([
    supabase
      .from("entries")
      .select(STATS_ENTRY_SELECT)
      .order("watched_on", { ascending: false })
      .order("created_at", { ascending: false }),
    getDiaryProfiles(client),
  ]);

  if (entriesResult.error) {
    throw new Error(`Failed to load diary stats: ${entriesResult.error.message}`);
  }

  const rawRows = (entriesResult.data ?? []) as unknown as RawEntryRecord[];
  const allEntries = rawRows.map((row) =>
    redactBlindPartnerRating(row, user.id),
  );

  const yearSet = new Set<number>();
  for (const entry of allEntries) {
    const parts = parseIsoDate(entry.watched_on);
    if (parts) {
      yearSet.add(parts.year);
    }
  }
  const availableYears = Array.from(yearSet).sort((a, b) => b - a);

  const scopedEntries =
    typeof year === "number" && Number.isFinite(year)
      ? allEntries.filter(
          (entry) => parseIsoDate(entry.watched_on)?.year === year,
        )
      : allEntries;

  const ownerProfile =
    profiles.find((profile) => profile.id === user.id) ??
    findProfileFromEntries(allEntries, user.id);

  const profilePartner = profiles.find((profile) => profile.id !== user.id);
  const fallbackPartner = findPartnerInfoFromEntries(allEntries, user.id);
  const partnerProfile = profilePartner ?? fallbackPartner.partnerProfile;
  const partnerId = partnerProfile?.id ?? fallbackPartner.partnerId;

  const statsData: DiaryStatsData = {
    currentUserId: user.id,
    partnerId,
    ownerName: ownerProfile?.display_name?.trim() || "You",
    partnerName: partnerProfile?.display_name?.trim() || "Co-viewer",
    ownerAccentColor: resolveAccentColor(ownerProfile?.accent_color, "#a84b2f"),
    partnerAccentColor: resolveAccentColor(
      partnerProfile?.accent_color,
      "#4A7C7C",
    ),
    availableYears,
    year: typeof year === "number" && Number.isFinite(year) ? year : null,
    stats: computeStats(scopedEntries, user.id, partnerId),
  };

  return {
    statsData,
    scopedEntries,
    supabase,
  };
}

/**
 * Server loader for `/stats` and `/recap/[year]`.
 * Fetches entries for the authenticated user, applies blind-rating redaction,
 * resolves both participants, and computes diary statistics (optionally scoped to `year`).
 */
export async function getDiaryStatsData(
  year?: number,
  client?: SupabaseClient<Database>,
): Promise<DiaryStatsData | null> {
  const loaded = await loadStatsAndScopedEntries(year, client);
  return loaded?.statsData ?? null;
}
