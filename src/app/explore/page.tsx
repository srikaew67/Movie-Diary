import { redirect } from "next/navigation";
import { Compass } from "lucide-react";

import { ExploreMoviesView } from "@/components/explore-movies-view";
import { NavShell } from "@/components/nav-shell";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { createClient } from "@/lib/supabase/server";
import { exploreTmdbMovies, type TmdbExploreResponse } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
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

  const [exploreResult, watchlistRows, entryRows] = await Promise.all([
    exploreTmdbMovies({ category: "trending", page: 1, locale }).catch(
      () => null,
    ),
    supabase
      .from("watchlist")
      .select("movies(tmdb_id)")
      .is("watched_entry_id", null),
    supabase.from("entries").select("movies(tmdb_id)"),
  ]);

  if (exploreResult) {
    exploreData = exploreResult;
  } else {
    initialError = dict.explore.unavailableError;
  }

  const extractTmdbIds = (
    rows: Array<{ movies: { tmdb_id: number | null } | null }> | null | undefined,
  ): number[] => {
    const ids = new Set<number>();
    for (const row of rows ?? []) {
      const tmdbId = row.movies?.tmdb_id;
      if (typeof tmdbId === "number") {
        ids.add(tmdbId);
      }
    }
    return Array.from(ids);
  };

  const initialWatchlistTmdbIds = extractTmdbIds(
    watchlistRows.data as Array<{ movies: { tmdb_id: number | null } | null }> | null,
  );
  const initialWatchedTmdbIds = extractTmdbIds(
    entryRows.data as Array<{ movies: { tmdb_id: number | null } | null }> | null,
  );

  return (
    <NavShell>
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
          initialWatchlistTmdbIds={initialWatchlistTmdbIds}
          initialWatchedTmdbIds={initialWatchedTmdbIds}
          initialError={initialError}
        />
      </div>
    </NavShell>
  );
}
