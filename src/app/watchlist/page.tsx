import { redirect } from "next/navigation";
import { Bookmark } from "lucide-react";

import { AddToWatchlistForm } from "@/app/watchlist/add-to-watchlist-form";
import { NavShell } from "@/components/nav-shell";
import { Badge } from "@/components/ui/badge";
import { WatchlistCard } from "@/components/watchlist-card";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { getNavShellUser } from "@/lib/nav-user";
import { getCurrentUser } from "@/lib/supabase/request-context";
import { getTmdbMovieDetails, needsLocalizedMovieFetch } from "@/lib/tmdb";
import { getActiveWatchlist } from "@/lib/watchlist";

export const dynamic = "force-dynamic";

export default async function WatchlistPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const [locale, rawItems, navUser] = await Promise.all([
    getServerLocale(),
    getActiveWatchlist(),
    getNavShellUser(),
  ]);

  const items = process.env.TMDB_API_KEY?.trim()
    ? await Promise.all(
        rawItems.map(async (item) => {
          if (!item.movie.tmdb_id || !needsLocalizedMovieFetch(item.movie, locale)) {
            return item;
          }
          const mediaType = item.movie.media_type === "tv" ? "tv" : "movie";
          try {
            const localized = await getTmdbMovieDetails(
              item.movie.tmdb_id,
              locale,
              mediaType,
            );
            return {
              ...item,
              movie: {
                ...item.movie,
                title: localized.title || item.movie.title,
                overview: localized.overview ?? item.movie.overview,
                genres:
                  localized.genres.length > 0
                    ? localized.genres
                    : item.movie.genres,
              },
            };
          } catch {
            return item;
          }
        }),
      )
    : rawItems;

  const dict = getDictionary(locale);

  return (
    <NavShell initialUser={navUser}>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                {dict.watchlist.title}
              </h1>
              {items.length > 0 ? (
                <Badge variant="secondary" className="tabular-nums">
                  {items.length}{" "}
                  {items.length === 1
                    ? dict.watchlist.filmSingular
                    : dict.watchlist.filmPlural}
                </Badge>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">
              {dict.watchlist.subtitle}
            </p>
          </div>
        </header>

        <AddToWatchlistForm />

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/90 bg-card/60 px-6 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Bookmark className="size-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-heading text-xl font-semibold text-foreground">
                {dict.watchlist.emptyTitle}
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">
                {dict.watchlist.emptyDesc}
              </p>
            </div>
          </div>
        ) : (
          <section aria-label="Active watchlist" className="space-y-4">
            {items.map((item) => (
              <WatchlistCard key={item.id} item={item} />
            ))}
          </section>
        )}
      </div>
    </NavShell>
  );
}
