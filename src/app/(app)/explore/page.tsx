import { redirect } from "next/navigation";
import { Compass } from "lucide-react";

import { ExploreMoviesView } from "@/components/explore-movies-view";
import { COPY } from "@/lib/copy";
import { attachExploreStatuses } from "@/lib/explore-status";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import { exploreTmdbMovies } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const [supabase, user] = await Promise.all([
    getRequestSupabaseClient(),
    getCurrentUser(),
  ]);

  if (!user) {
    redirect("/login");
  }

  const exploreData = await exploreTmdbMovies({
    category: "trending",
    mediaType: "all",
    page: 1,
    locale: "en",
  }).catch(() => null);
  const initialMovies = exploreData
    ? await attachExploreStatuses(supabase, exploreData.results)
    : [];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2.5 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          <Compass className="size-7 text-primary" aria-hidden="true" />
          <span>{COPY.explore.title}</span>
        </h1>
        <p className="text-sm text-muted-foreground">{COPY.explore.subtitle}</p>
      </div>

      <ExploreMoviesView
        initialMovies={initialMovies}
        initialPage={exploreData?.page ?? 1}
        initialTotalPages={exploreData?.totalPages ?? 1}
        initialError={exploreData ? null : COPY.explore.unavailableError}
      />
    </div>
  );
}
