import { redirect } from "next/navigation";
import { Compass } from "lucide-react";

import { ExploreMoviesView } from "@/components/explore-movies-view";
import { NavShell } from "@/components/nav-shell";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { getNavShellUser } from "@/lib/nav-user";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import { exploreTmdbMovies, type TmdbExploreResponse } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

type MovieTmdbRefRow = {
  movies: {
    tmdb_id: number | null;
    media_type?: "movie" | "tv" | null;
  } | null;
};

function extractMediaKeys(rows: MovieTmdbRefRow[] | null | undefined): string[] {
  const keys = new Set<string>();
  for (const row of rows ?? []) {
    const tmdbId = row.movies?.tmdb_id;
    if (typeof tmdbId === "number") {
      const mediaType = row.movies?.media_type === "tv" ? "tv" : "movie";
      keys.add(`${mediaType}:${tmdbId}`);
    }
  }
  return Array.from(keys);
}

export default async function ExplorePage() {
  const [supabase, user] = await Promise.all([
    getRequestSupabaseClient(),
    getCurrentUser(),
  ]);

  if (!user) {
    redirect("/login");
  }

  const locale = await getServerLocale();
  const dict = getDictionary(locale);

  let exploreData: TmdbExploreResponse = {
    results: [],
    page: 1,
    totalPages: 1,
  };
  let initialError: string | null = null;

  const [exploreResult, watchlistRows, entryRows, navUser] = await Promise.all([
    exploreTmdbMovies({
      category: "trending",
      mediaType: "all",
      page: 1,
      locale,
    }).catch(() => null),
    supabase
      .from("watchlist")
      .select("movies(tmdb_id, media_type)")
      .is("watched_entry_id", null),
    supabase.from("entries").select("movies(tmdb_id, media_type)"),
    getNavShellUser(),
  ]);

  if (exploreResult) {
    exploreData = exploreResult;
  } else {
    initialError = dict.explore.unavailableError;
  }

  const initialWatchlistKeys = extractMediaKeys(
    watchlistRows.data as MovieTmdbRefRow[] | null,
  );
  const initialWatchedKeys = extractMediaKeys(
    entryRows.data as MovieTmdbRefRow[] | null,
  );

  return (
    <NavShell initialUser={navUser}>
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2.5 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            <Compass className="size-7 text-primary" aria-hidden="true" />
            <span>{dict.explore.title}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {dict.explore.subtitle}
          </p>
        </div>

        <ExploreMoviesView
          initialMovies={exploreData.results}
          initialPage={exploreData.page}
          initialTotalPages={exploreData.totalPages}
          initialWatchlistKeys={initialWatchlistKeys}
          initialWatchedKeys={initialWatchedKeys}
          initialError={initialError}
        />
      </div>
    </NavShell>
  );
}
