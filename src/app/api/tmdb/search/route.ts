import { NextResponse } from "next/server";
import { z } from "zod";

import { normalizeLocale } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { isUserAllowlisted } from "@/lib/supabase/allowlist";
import { createClient } from "@/lib/supabase/server";
import {
  TmdbUnavailableError,
  searchTmdbMovies,
  type ExploreMediaType,
} from "@/lib/tmdb";

const searchQuerySchema = z
  .string()
  .trim()
  .max(200, "Search query must be at most 200 characters");

/**
 * Authenticated server-side proxy for TMDB movie search (`GET /api/tmdb/search?q=...`).
 * Returns `503` with `{ fallbackToManual: true }` when TMDB is unavailable or rate-limited.
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowlisted = await isUserAllowlisted(supabase);
  if (!allowlisted) {
    return NextResponse.json(
      { error: "Access restricted to allowlisted users." },
      { status: 403 },
    );
  }

  const { searchParams } = new URL(request.url);
  const rawQuery = searchParams.get("q");

  if (rawQuery === null) {
    return NextResponse.json(
      { error: "Missing search query parameter 'q'" },
      { status: 400 },
    );
  }

  const parsedQuery = searchQuerySchema.safeParse(rawQuery);
  if (!parsedQuery.success) {
    return NextResponse.json(
      {
        error: parsedQuery.error.issues[0]?.message ?? "Invalid search query",
      },
      { status: 400 },
    );
  }

  if (parsedQuery.data.length === 0) {
    return NextResponse.json({ results: [] }, { status: 200 });
  }

  const rawLang = searchParams.get("lang");
  const locale = rawLang
    ? normalizeLocale(rawLang)
    : await getServerLocale();
  const rawType = searchParams.get("type");
  const mediaType: ExploreMediaType =
    rawType === "tv" || rawType === "all" ? rawType : "movie";

  try {
    const results = await searchTmdbMovies(parsedQuery.data, locale, mediaType);
    return NextResponse.json({ results }, { status: 200 });
  } catch (error) {
    if (error instanceof TmdbUnavailableError) {
      return NextResponse.json(
        { error: error.message, fallbackToManual: true },
        { status: 503 },
      );
    }

    return NextResponse.json(
      { error: "Failed to search movies" },
      { status: 500 },
    );
  }
}
