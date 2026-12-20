"use client";

import { useEffect, useRef } from "react";
import { loadTitleInfo } from "./load-title-info";
import Image from "next/image";
import Link from "next/link";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Film,
  Loader2,
  PlusCircle,
} from "lucide-react";

import { TmdbRatingBadge } from "@/components/imdb-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { COPY } from "@/lib/copy";
import { getTmdbPosterUrl, type TmdbMovieResult } from "@/lib/tmdb";
import { cn } from "@/lib/utils";

export interface ExploreMovieCardProps {
  movie: TmdbMovieResult;
  logHref: string;
  inWatchlist: boolean;
  isWatched: boolean;
  isAdding: boolean;
  onSelect: (movie: TmdbMovieResult) => void;
  onAddWatchlist: (movie: TmdbMovieResult) => void;
}

/**
 * Grid card representing a single TMDB movie or TV series in Explore with
 * poster, status badges, detail trigger, watchlist action, and diary log link.
 */
export function ExploreMovieCard({
  movie,
  logHref,
  inWatchlist,
  isWatched,
  isAdding,
  onSelect,
  onAddWatchlist,
}: ExploreMovieCardProps) {
  const posterUrl = getTmdbPosterUrl(movie.posterPath, "w342");
  const isSeries = movie.mediaType === "tv";
  const timer = useRef<number | undefined>(undefined);
  function cancelPreview() {
    window.clearTimeout(timer.current);
  }
  useEffect(() => cancelPreview, [movie]);

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-border/90 bg-card text-card-foreground shadow-xs transition-colors hover:border-primary/40">
      <button
        type="button"
        aria-label={COPY.explore.detailsFor(movie.title)}
        onMouseEnter={() => {
          timer.current = window.setTimeout(
            () => void loadTitleInfo(movie),
            200,
          );
        }}
        onMouseLeave={cancelPreview}
        onPointerDown={() => {
          cancelPreview();
          void loadTitleInfo(movie);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ")
            void loadTitleInfo(movie);
        }}
        onClick={() => onSelect(movie)}
        className="group flex flex-1 flex-col text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="relative aspect-[2/3] w-full overflow-hidden bg-muted">
          {posterUrl ? (
            <Image
              src={posterUrl}
              alt={movie.title}
              fill
              unoptimized
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
              <Film className="size-8" aria-hidden="true" />
            </div>
          )}

          <div className="absolute top-2 left-2 flex flex-wrap gap-1">
            {isSeries ? (
              <span className="inline-flex items-center rounded-full bg-primary/90 px-2 py-0.5 text-[10px] font-semibold text-primary-foreground shadow-xs">
                {COPY.explore.seriesBadge}
              </span>
            ) : null}
            {isWatched ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-medium text-foreground shadow-xs backdrop-blur-xs">
                <Check
                  className="size-3 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>{COPY.explore.watchedBadge}</span>
              </span>
            ) : null}
          </div>

          {movie.tmdbRating != null ? (
            <div className="absolute right-2 bottom-2 rounded-full bg-background/90 px-1.5 py-0.5 shadow-xs backdrop-blur-xs">
              <TmdbRatingBadge rating={movie.tmdbRating} size="xs" />
            </div>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col gap-1.5 p-3">
          <h2 className="line-clamp-2 font-heading text-sm leading-snug font-semibold text-foreground group-hover:text-primary sm:text-base">
            {movie.title}
          </h2>
          <p className="text-xs text-muted-foreground tabular-nums">
            {movie.year ?? "—"}
          </p>
          {movie.genres.length > 0 ? (
            <div className="mt-auto flex flex-wrap gap-1 pt-1">
              {movie.genres.slice(0, 2).map((genre) => (
                <Badge
                  key={genre}
                  variant="secondary"
                  className="px-1.5 py-0 text-[10px] font-normal"
                >
                  {genre}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      </button>

      <div className="flex flex-col gap-1.5 border-t border-border/70 p-2.5 sm:flex-row">
        <Button
          type="button"
          size="xs"
          variant={inWatchlist ? "secondary" : "outline"}
          disabled={inWatchlist || isAdding}
          onClick={() => onAddWatchlist(movie)}
          className={cn("flex-1 gap-1", inWatchlist && "text-foreground/80")}
        >
          {isAdding ? (
            <>
              <Loader2 className="size-3 animate-spin" aria-hidden="true" />
              <span>{COPY.explore.addingWatchlist}</span>
            </>
          ) : inWatchlist ? (
            <>
              <BookmarkCheck className="size-3" aria-hidden="true" />
              <span>{COPY.explore.inWatchlist}</span>
            </>
          ) : (
            <>
              <Bookmark className="size-3" aria-hidden="true" />
              <span>{COPY.explore.addWatchlist}</span>
            </>
          )}
        </Button>

        <Button asChild size="xs" className="flex-1 gap-1">
          <Link href={logHref}>
            <PlusCircle className="size-3" aria-hidden="true" />
            <span>{COPY.explore.logMovie}</span>
          </Link>
        </Button>
      </div>
    </article>
  );
}
