import {
  getTodayDateString,
  parseIsoDate,
  type IsoDateParts,
} from "@/lib/date";
import type { DiaryEntry, OnThisDayEntry } from "./types";

const MONTH_DAY_PATTERN = /^(\d{2})-(\d{2})$/;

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
