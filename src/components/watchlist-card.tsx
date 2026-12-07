"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Film, Loader2, Trash2 } from "lucide-react";

import { removeFromWatchlistAction } from "@/app/watchlist/actions";
import { useI18n } from "@/components/i18n-provider";
import { TmdbRatingBadge } from "@/components/imdb-badge";
import { ProfileAvatar } from "@/components/profile-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getTmdbPosterUrl, localizeTmdbGenres } from "@/lib/tmdb";
import { resolveAccentColor } from "@/lib/utils";
import type { WatchlistEntryView } from "@/lib/watchlist";

export interface WatchlistCardProps {
  item: WatchlistEntryView;
}

/**
 * Shared watchlist card showing film details, who added it, an optional note,
 * a one-tap link to mark the film as watched, and a remove action.
 */
export function WatchlistCard({ item }: WatchlistCardProps) {
  const { locale, dict } = useI18n();
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const posterUrl = getTmdbPosterUrl(item.movie.poster_path, "w342");
  const addedByName =
    item.addedByProfile?.display_name?.trim() || "Member";
  const accentColor = resolveAccentColor(
    item.addedByProfile?.accent_color,
    "#a84b2f",
  );
  const mediaType = item.movie.media_type === "tv" ? "tv" : "movie";
  const genres = localizeTmdbGenres(
    item.movie.genres ?? [],
    locale,
    mediaType,
  ).slice(0, 4);

  const handleRemove = () => {
    setError(null);
    startTransition(async () => {
      const result = await removeFromWatchlistAction(item.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  return (
    <article
      data-testid="watchlist-card"
      className="flex flex-col gap-4 rounded-xl border border-border/90 bg-card p-4 text-card-foreground shadow-xs transition-colors hover:border-primary/35 sm:flex-row sm:items-start"
    >
      {posterUrl ? (
        <div className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-lg border border-border/80 bg-muted sm:w-28">
          <Image
            src={posterUrl}
            alt={`${item.movie.title} poster`}
            fill
            unoptimized
            sizes="(max-width: 640px) 96px, 112px"
            className="object-cover"
          />
        </div>
      ) : (
        <div
          data-testid="watchlist-poster-fallback"
          aria-hidden="true"
          className="flex aspect-[2/3] w-24 shrink-0 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/90 bg-secondary/45 p-2 text-center text-muted-foreground sm:w-28"
        >
          <Film className="size-6 text-primary/70" aria-hidden="true" />
          <span className="line-clamp-2 font-heading text-xs font-medium text-foreground">
            {item.movie.title}
          </span>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="font-heading text-xl font-semibold leading-snug tracking-tight text-foreground">
                  {item.movie.title}
                </h2>
                {item.movie.year ? (
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {item.movie.year}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {item.movie.media_type === "tv" ? (
                  <Badge variant="default" className="text-[11px]">
                    {dict.entryCard.seriesBadge}
                  </Badge>
                ) : null}
                {item.movie.runtime_min ? (
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3.5" aria-hidden="true" />
                    <span>
                      {item.movie.runtime_min} {dict.entryDetail.min}
                    </span>
                  </p>
                ) : null}
                <TmdbRatingBadge rating={item.movie.tmdb_rating} size="xs" />
              </div>
            </div>

            <span
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-1.5 text-xs font-medium text-foreground"
              style={{ borderColor: accentColor }}
            >
              <ProfileAvatar
                name={addedByName}
                avatarUrl={item.addedByProfile?.avatarSignedUrl}
                accentColor={accentColor}
                size="xs"
              />
              <span>
                {dict.watchlist.addedBy} {addedByName}
              </span>
            </span>
          </div>

          {genres.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {genres.map((genre) => (
                <Badge key={genre} variant="secondary" className="font-normal">
                  {genre}
                </Badge>
              ))}
            </div>
          ) : null}

          {item.movie.overview ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {item.movie.overview}
            </p>
          ) : null}

          {item.note ? (
            <p className="rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-sm text-foreground/90">
              {item.note}
            </p>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button asChild size="sm" className="gap-1.5">
            <Link
              href={`/entries/new?movieId=${item.movie_id}&watchlistId=${item.id}`}
            >
              <CheckCircle2 className="size-4" aria-hidden="true" />
              <span>{dict.watchlist.markAsWatched}</span>
            </Link>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleRemove}
            className="gap-1.5 text-muted-foreground hover:text-destructive"
          >
            {isPending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="size-3.5" aria-hidden="true" />
            )}
            <span>{dict.watchlist.remove}</span>
          </Button>
        </div>
      </div>
    </article>
  );
}
