import { NextResponse } from "next/server";
import { z } from "zod";

import { normalizeLocale } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { isUserAllowlisted } from "@/lib/supabase/allowlist";
import { createClient } from "@/lib/supabase/server";
import {
  TmdbUnavailableError,
  exploreTmdbMovies,
  type ExploreCategory,
  type ExploreMediaType,
  type ExploreSort,
} from "@/lib/tmdb";

const exploreQuerySchema = z.object({
  category: z
    .enum(["trending", "now_playing", "top_rated", "upcoming"])
    .optional(),
  type: z.enum(["all", "movie", "tv"]).optional(),
  genre: z.coerce.number().int().positive().optional(),
  sort: z
    .enum(["popularity.desc", "vote_average.desc", "primary_release_date.desc"])
    .optional(),
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
});

/**
 * Authenticated server-side proxy for TMDB movie exploration (`GET /api/tmdb/explore`).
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
  const parsed = exploreQuerySchema.safeParse({
    category: searchParams.get("category") ?? undefined,
    type: searchParams.get("type") ?? undefined,
    genre: searchParams.get("genre") ?? undefined,
    sort: searchParams.get("sort") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    page: searchParams.get("page") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid explore query" },
      { status: 400 },
    );
  }

  const rawLang = searchParams.get("lang");
  const locale = rawLang ? normalizeLocale(rawLang) : await getServerLocale();

  try {
    const data = await exploreTmdbMovies({
      category: (parsed.data.category as ExploreCategory) ?? "trending",
      mediaType: (parsed.data.type as ExploreMediaType) ?? "movie",
      genreId: parsed.data.genre ?? null,
      sort: (parsed.data.sort as ExploreSort) ?? null,
      query: parsed.data.q ?? null,
      page: parsed.data.page ?? 1,
      locale,
    });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    if (error instanceof TmdbUnavailableError) {
      return NextResponse.json(
        { error: error.message, fallbackToManual: true },
        { status: 503 },
      );
    }

    return NextResponse.json(
      { error: "Failed to load movies from TMDB" },
      { status: 500 },
    );
  }
}
