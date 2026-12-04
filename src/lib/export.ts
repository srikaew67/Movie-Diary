import type { SupabaseClient } from "@supabase/supabase-js";

import {
  redactBlindPartnerRating,
  type DiaryEntry,
  type EntryProfile,
  type RawEntryRecord,
} from "@/lib/entries";
import { createClient } from "@/lib/supabase/server";
import type { Database, Movie } from "@/types/database";

const EXPORT_ENTRY_SELECT = `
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
  ),
  entry_photos (
    id,
    entry_id,
    storage_path,
    caption,
    created_at
  )
`;

const EXPORT_WATCHLIST_SELECT = `
  id,
  movie_id,
  added_by,
  note,
  watched_entry_id,
  created_at,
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
  profile:profiles (
    id,
    display_name,
    avatar_url,
    accent_color
  )
`;

const CSV_HEADERS = [
  "entry_id",
  "watched_on",
  "title",
  "original_title",
  "year",
  "runtime_min",
  "genres",
  "watched_where",
  "occasion",
  "shared_note",
  "blind_rating",
  "average_score",
  "my_score",
  "my_note",
  "partner_name",
  "partner_score",
  "partner_note",
  "tmdb_id",
  "created_at",
] as const;

export interface ExportWatchlistItem {
  id: string;
  movie_id: string;
  added_by: string;
  note: string | null;
  watched_entry_id: string | null;
  created_at: string;
  movie: Movie;
  addedByProfile: EntryProfile | null;
}

interface RawExportWatchlistRecord {
  id: string;
  movie_id: string;
  added_by: string;
  note: string | null;
  watched_entry_id: string | null;
  created_at: string;
  movie?: Movie | Movie[] | null;
  movies?: Movie | Movie[] | null;
  addedByProfile?: EntryProfile | EntryProfile[] | null;
  profile?: EntryProfile | EntryProfile[] | null;
  profiles?: EntryProfile | EntryProfile[] | null;
}

export interface ExportPayload {
  exportedAt: string;
  entries: DiaryEntry[];
  watchlist: ExportWatchlistItem[];
}

export interface BuildExportPayloadInput {
  entries: DiaryEntry[];
  watchlist: ExportWatchlistItem[];
  exportedAt?: string;
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function projectWatchlistRow(
  row: RawExportWatchlistRecord,
): ExportWatchlistItem {
  const movie = unwrapSingle(row.movie) ?? unwrapSingle(row.movies);
  if (!movie) {
    throw new Error(`Watchlist item ${row.id} is missing joined movie metadata`);
  }

  const addedByProfile =
    unwrapSingle(row.addedByProfile) ??
    unwrapSingle(row.profile) ??
    unwrapSingle(row.profiles);

  return {
    id: row.id,
    movie_id: row.movie_id,
    added_by: row.added_by,
    note: row.note,
    watched_entry_id: row.watched_entry_id,
    created_at: row.created_at,
    movie,
    addedByProfile,
  };
}

/**
 * Escapes a single CSV cell according to RFC 4180:
 * `null`/`undefined` become `""`, numeric `0` becomes `"0"`, and any cell containing
 * `,`, `"`, `\r`, or `\n` is wrapped in double quotes with internal quotes doubled.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  const text = String(value);
  if (/[,"\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Serializes already-redacted `DiaryEntry` rows to an RFC 4180 CSV string.
 */
export function entriesToCsv(rows: DiaryEntry[]): string {
  const headerLine = CSV_HEADERS.map(escapeCsvCell).join(",");
  if (rows.length === 0) {
    return headerLine;
  }

  const dataLines = rows.map((entry) => {
    const visibleMyRating =
      entry.myRating && !entry.myRating.isHidden ? entry.myRating : null;
    const visiblePartnerRating =
      entry.partnerRating && !entry.partnerRating.isHidden
        ? entry.partnerRating
        : null;

    const cells: unknown[] = [
      entry.id,
      entry.watched_on,
      entry.movie.title,
      entry.movie.original_title,
      entry.movie.year,
      entry.movie.runtime_min,
      (entry.movie.genres ?? []).join(", "),
      entry.watched_where,
      entry.occasion,
      entry.shared_note,
      entry.blind_rating,
      entry.averageScore,
      visibleMyRating?.score ?? null,
      visibleMyRating?.note ?? null,
      entry.partnerRating?.profile?.display_name ?? null,
      visiblePartnerRating?.score ?? null,
      visiblePartnerRating?.note ?? null,
      entry.movie.tmdb_id,
      entry.created_at,
    ];

    return cells.map(escapeCsvCell).join(",");
  });

  return [headerLine, ...dataLines].join("\r\n");
}

/**
 * Assembles the canonical JSON export payload `{ exportedAt, entries, watchlist }`.
 */
export function buildExportPayload(
  input: BuildExportPayloadInput,
): ExportPayload {
  return {
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    entries: input.entries,
    watchlist: input.watchlist,
  };
}

/**
 * Fetches all diary entries and watchlist items for the authenticated user,
 * enforcing blind-rating redaction before constructing the export payload.
 */
export async function getExportData(
  client?: SupabaseClient<Database>,
  authenticatedUserId?: string,
): Promise<ExportPayload | null> {
  const supabase = client ?? (await createClient());

  let userId = authenticatedUserId;
  if (!userId) {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }
    userId = user.id;
  }

  const [entriesResult, watchlistResult] = await Promise.all([
    supabase
      .from("entries")
      .select(EXPORT_ENTRY_SELECT)
      .order("watched_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("watchlist")
      .select(EXPORT_WATCHLIST_SELECT)
      .order("created_at", { ascending: false }),
  ]);

  if (entriesResult.error) {
    throw new Error(
      `Failed to export diary entries: ${entriesResult.error.message}`,
    );
  }
  if (watchlistResult.error) {
    throw new Error(
      `Failed to export watchlist items: ${watchlistResult.error.message}`,
    );
  }

  const rawEntries = (entriesResult.data ?? []) as unknown as RawEntryRecord[];
  const rawWatchlist = (watchlistResult.data ??
    []) as unknown as RawExportWatchlistRecord[];

  // Critical privacy invariant: redact hidden partner ratings before returning JSON or CSV.
  const redactedEntries = rawEntries.map((row) =>
    redactBlindPartnerRating(row, userId),
  );
  const watchlist = rawWatchlist.map(projectWatchlistRow);

  return buildExportPayload({
    entries: redactedEntries,
    watchlist,
  });
}
