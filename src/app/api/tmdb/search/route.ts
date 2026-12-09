import { NextResponse } from "next/server";
import { z } from "zod";

import {
  privateApiJson,
  requireAllowlistedApiUser,
} from "@/lib/supabase/api-auth";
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
  const auth = await requireAllowlistedApiUser();
  if (auth instanceof NextResponse) {
    return auth;
  }

  const { searchParams } = new URL(request.url);
  const rawQuery = searchParams.get("q");

  if (rawQuery === null) {
    return privateApiJson({ error: "Missing search query parameter 'q'" }, 400);
  }

  const parsedQuery = searchQuerySchema.safeParse(rawQuery);
  if (!parsedQuery.success) {
    return privateApiJson(
      {
        error: parsedQuery.error.issues[0]?.message ?? "Invalid search query",
      },
      400,
    );
  }

  if (parsedQuery.data.length === 0) {
    return privateApiJson({ results: [] });
  }

  const rawType = searchParams.get("type");
  const mediaType: ExploreMediaType =
    rawType === "tv" || rawType === "all" ? rawType : "movie";

  try {
    const results = await searchTmdbMovies(parsedQuery.data, "en", mediaType);
    return privateApiJson({ results });
  } catch (error) {
    if (error instanceof TmdbUnavailableError) {
      return privateApiJson(
        { error: error.message, fallbackToManual: true },
        503,
      );
    }

    return privateApiJson({ error: "Failed to search movies" }, 500);
  }
}
