import { RATING_MAX, RATING_MIN } from "@/lib/config";
import { parseIsoDate } from "@/lib/date";
import type { DiaryEntry, TimelineQueryParams } from "./types";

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

  return {
    page,
    q,
    year,
    genre,
    minScore,
    maxScore,
  };
}

/**
 * Extracts sorted unique watched years and genres across diary entries for filter controls.
 */
export function extractTimelineFacets(entries: DiaryEntry[]): {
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

/**
 * Evaluates whether a redacted diary entry satisfies all active timeline search/filter criteria.
 */
export function matchesTimelineFilters(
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
    const hasGenre = (entry.movie.genres ?? []).some(
      (g) => g.trim().toLowerCase() === normalizedGenre,
    );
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

  return true;
}
