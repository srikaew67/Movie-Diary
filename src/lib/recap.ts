import type { SupabaseClient } from "@supabase/supabase-js";

import { getTodayDateString, parseIsoDate, type IsoDateParts } from "@/lib/date";
import {
  redactBlindPartnerRating,
  type DiaryEntry,
  type RawEntryRecord,
} from "@/lib/entries";
import {
  getDiaryStatsData,
  type DiaryStats,
  type MonthlyCount,
  type TopTogetherEntry,
} from "@/lib/stats";
import { getSignedMediaUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

const MIN_RECAP_YEAR = 1888;
const MAX_RECAP_YEAR = 2100;
const MONTH_DAY_PATTERN = /^(\d{2})-(\d{2})$/;

const RECAP_ENTRY_SELECT = `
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

export interface OnThisDayEntry {
  entry: DiaryEntry;
  yearsAgo: number;
}

export interface RecapHighlights {
  topMovie: TopTogetherEntry | null;
  firstMovie: DiaryEntry | null;
  lastMovie: DiaryEntry | null;
  busiestMonth: MonthlyCount | null;
}

export interface YearlyRecapData extends RecapHighlights {
  year: number;
  entries: DiaryEntry[];
  stats: DiaryStats;
  availableYears: number[];
  ownerLabel: string;
  partnerLabel: string;
  ownerAccentColor: string;
  partnerAccentColor: string;
}

/**
 * Validates that `year` is a Gregorian cinema-era integer supported by `/recap/[year]`.
 */
export function isValidRecapYear(year: number): boolean {
  return (
    Number.isInteger(year) && year >= MIN_RECAP_YEAR && year <= MAX_RECAP_YEAR
  );
}

function parseReferenceDate(reference?: string): IsoDateParts | null {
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

function formatReferenceParts(parts: IsoDateParts): string {
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(
    2,
    "0",
  )}-${String(parts.day).padStart(2, "0")}`;
}

async function attachSignedPosterUrls(
  entries: DiaryEntry[],
  supabase: SupabaseClient<Database>,
  useServerCache: boolean,
): Promise<DiaryEntry[]> {
  if (entries.length === 0) {
    return entries;
  }

  const pathsToSign: string[] = [];
  for (const entry of entries) {
    if (!entry.movie.poster_path && entry.movie.poster_storage_path) {
      pathsToSign.push(entry.movie.poster_storage_path);
    }
  }

  const signedUrls = await getSignedMediaUrls(pathsToSign, supabase, {
    useServerCache,
  });

  return entries.map((entry) => ({
    ...entry,
    posterSignedUrl:
      !entry.movie.poster_path && entry.movie.poster_storage_path
        ? (signedUrls[entry.movie.poster_storage_path] ?? null)
        : null,
  }));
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

/**
 * Loads prior-year "On This Day" diary memories for the authenticated user,
 * applying blind-rating redaction and signing any private poster storage paths.
 */
export async function getOnThisDayEntries(
  monthDay?: string,
  client?: SupabaseClient<Database>,
): Promise<OnThisDayEntry[]> {
  const refParts = parseReferenceDate(monthDay);
  if (!refParts) {
    return [];
  }

  const supabase = client ?? (await createClient());
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return [];
  }

  const { data, error } = await supabase
    .from("entries")
    .select(RECAP_ENTRY_SELECT)
    .order("watched_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(
      `Failed to load On This Day entries: ${error.message}`,
    );
  }

  const rawRows = (data ?? []) as unknown as RawEntryRecord[];
  const redactedEntries = rawRows.map((row) =>
    redactBlindPartnerRating(row, user.id),
  );
  const matched = selectOnThisDayEntries(
    redactedEntries,
    formatReferenceParts(refParts),
  );

  if (matched.length === 0) {
    return [];
  }

  const signedEntries = await attachSignedPosterUrls(
    matched.map((item) => item.entry),
    supabase,
    client === undefined,
  );

  return matched.map((item, index) => ({
    entry: signedEntries[index] ?? item.entry,
    yearsAgo: item.yearsAgo,
  }));
}

/**
 * Loads all diary entries watched within `year` (`YYYY-01-01` through `YYYY-12-31`)
 * with blind-rating redaction and signed private poster URLs.
 */
export async function getEntriesForYear(
  year: number,
  client?: SupabaseClient<Database>,
): Promise<DiaryEntry[]> {
  if (!isValidRecapYear(year)) {
    return [];
  }

  const supabase = client ?? (await createClient());
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return [];
  }

  const yearPrefix = String(year).padStart(4, "0");
  const startDate = `${yearPrefix}-01-01`;
  const endDate = `${yearPrefix}-12-31`;

  const { data, error } = await supabase
    .from("entries")
    .select(RECAP_ENTRY_SELECT)
    .gte("watched_on", startDate)
    .lte("watched_on", endDate)
    .order("watched_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(
      `Failed to load entries for ${year}: ${error.message}`,
    );
  }

  const rawRows = (data ?? []) as unknown as RawEntryRecord[];
  const redactedForYear = rawRows
    .map((row) => redactBlindPartnerRating(row, user.id))
    .filter((entry) => parseIsoDate(entry.watched_on)?.year === year);

  return attachSignedPosterUrls(
    redactedForYear,
    supabase,
    client === undefined,
  );
}

/**
 * Derives headline yearly recap highlights from chronological entries and stats.
 */
export function computeRecapHighlights(
  entries: DiaryEntry[],
  stats: DiaryStats,
): RecapHighlights {
  if (entries.length === 0) {
    return {
      topMovie: null,
      firstMovie: null,
      lastMovie: null,
      busiestMonth: null,
    };
  }

  const chronological = [...entries].sort(
    (a, b) =>
      a.watched_on.localeCompare(b.watched_on) ||
      a.created_at.localeCompare(b.created_at),
  );

  const firstMovie = chronological[0] ?? null;
  const lastMovie = chronological[chronological.length - 1] ?? null;
  const topMovie = stats.top10Together[0] ?? null;

  let busiestMonth: MonthlyCount | null = null;
  for (const monthCount of stats.moviesPerMonth) {
    if (
      !busiestMonth ||
      monthCount.count > busiestMonth.count ||
      (monthCount.count === busiestMonth.count &&
        monthCount.month.localeCompare(busiestMonth.month) < 0)
    ) {
      busiestMonth = monthCount;
    }
  }

  return {
    topMovie,
    firstMovie,
    lastMovie,
    busiestMonth,
  };
}

/**
 * Server loader for `/recap/[year]`. Aggregates yearly diary stats, entries,
 * participant labels/colors, available years, and yearly highlights.
 */
export async function getYearlyRecap(
  year: number,
  client?: SupabaseClient<Database>,
): Promise<YearlyRecapData | null> {
  if (!isValidRecapYear(year)) {
    return null;
  }

  const [statsData, entries] = await Promise.all([
    getDiaryStatsData(year, client),
    getEntriesForYear(year, client),
  ]);

  if (!statsData) {
    return null;
  }

  const highlights = computeRecapHighlights(entries, statsData.stats);

  return {
    year,
    entries,
    stats: statsData.stats,
    availableYears: statsData.availableYears,
    ownerLabel: statsData.ownerName,
    partnerLabel: statsData.partnerName,
    ownerAccentColor: statsData.ownerAccentColor,
    partnerAccentColor: statsData.partnerAccentColor,
    ...highlights,
  };
}
