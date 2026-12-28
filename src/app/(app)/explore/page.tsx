import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Compass } from "lucide-react";

import { ExploreMoviesView } from "@/components/explore-movies-view";
import { Skeleton } from "@/components/ui/skeleton";
import { COPY } from "@/lib/copy";
import { attachExploreStatuses } from "@/lib/explore-status";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import { exploreTmdbMovies } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

const PLACEHOLDER_CARDS = Array.from({ length: 8 }, (_, index) => index);

function ExploreFeedSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <section
        aria-hidden="true"
        className="space-y-3 rounded-xl border border-border bg-card/70 p-4"
      >
        <Skeleton className="h-10 w-full rounded-md" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-8 w-24 rounded-full" />
          <Skeleton className="h-8 w-24 rounded-full" />
          <Skeleton className="h-8 w-28 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {PLACEHOLDER_CARDS.map((card) => (
          <div
            key={card}
            className="overflow-hidden rounded-xl border border-border/80 bg-card"
          >
            <Skeleton className="aspect-[2/3] w-full rounded-none" />
            <div className="space-y-2 p-3">
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-3 w-2/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

async function ExploreFeed() {
  const [supabase, exploreData] = await Promise.all([
    getRequestSupabaseClient(),
    exploreTmdbMovies({
      category: "trending",
      mediaType: "all",
      page: 1,
      locale: "en",
    }).catch(() => null),
  ]);

  const initialMovies = exploreData
    ? await attachExploreStatuses(supabase, exploreData.results)
    : [];

  return (
    <ExploreMoviesView
      initialMovies={initialMovies}
      initialPage={exploreData?.page ?? 1}
      initialTotalPages={exploreData?.totalPages ?? 1}
      initialError={exploreData ? null : COPY.explore.unavailableError}
    />
  );
}

export default async function ExplorePage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2.5 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          <Compass className="size-7 text-primary" aria-hidden="true" />
          <span>{COPY.explore.title}</span>
        </h1>
        <p className="text-sm text-muted-foreground">{COPY.explore.subtitle}</p>
      </div>

      <Suspense fallback={<ExploreFeedSkeleton />}>
        <ExploreFeed />
      </Suspense>
    </div>
  );
}
