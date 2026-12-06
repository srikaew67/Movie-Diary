import type { Locale } from "@/lib/i18n";

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const SHORT_MONTHS_EN = [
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

const SHORT_MONTHS_TH = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
] as const;

const FULL_MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const FULL_MONTHS_TH = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
] as const;

export interface IsoDateParts {
  year: number;
  month: number;
  day: number;
}

/**
 * Parses a `YYYY-MM-DD` calendar string into integer parts and verifies that it
 * represents a real Gregorian calendar date (rejecting e.g. `2026-02-30`).
 */
export function parseIsoDate(isoDate: string): IsoDateParts | null {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  // Validate calendar rollover in UTC so local timezone offsets cannot shift the day.
  const probe = new Date(Date.UTC(year, month - 1, day));
  probe.setUTCFullYear(year);
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

/**
 * Returns `true` when `isoDate` is a valid `YYYY-MM-DD` calendar date.
 */
export function isValidIsoDate(isoDate: string): boolean {
  return parseIsoDate(isoDate) !== null;
}

/**
 * Formats a `YYYY-MM-DD` date string without timezone shifts in English (`Dec 4, 2026`)
 * or Thai (`4 ธ.ค. 2026`).
 */
export function formatWatchedDate(
  isoDate: string,
  locale: Locale = "en",
): string {
  const parts = parseIsoDate(isoDate);
  if (!parts) {
    throw new Error(`Invalid YYYY-MM-DD calendar date: "${isoDate}"`);
  }

  if (locale === "th") {
    return `${parts.day} ${SHORT_MONTHS_TH[parts.month - 1]} ${parts.year}`;
  }

  return `${SHORT_MONTHS_EN[parts.month - 1]} ${parts.day}, ${parts.year}`;
}

/**
 * Formats a calendar month/year grouping header (`December 2026` / `ธันวาคม 2026`).
 */
export function formatMonthYearLabel(
  year: number,
  month: number,
  locale: Locale = "en",
): string {
  const index = Math.min(11, Math.max(0, month - 1));
  if (locale === "th") {
    return `${FULL_MONTHS_TH[index]} ${year}`;
  }
  return `${FULL_MONTHS_EN[index]} ${year}`;
}

/**
 * Returns today's local calendar date formatted as `YYYY-MM-DD` without UTC conversion.
 */
export function getTodayDateString(now: Date = new Date()): string {
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
