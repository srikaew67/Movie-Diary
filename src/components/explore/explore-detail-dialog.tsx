"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Loader2,
  PlusCircle,
} from "lucide-react";

import { TmdbRatingBadge } from "@/components/imdb-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { COPY } from "@/lib/copy";
import { getTmdbPosterUrl, type TmdbMovieResult } from "@/lib/tmdb";

export interface ExploreDetailDialogProps {
  movie: TmdbMovieResult | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  logHref: string;
  inWatchlist: boolean;
  isWatched: boolean;
  isAdding: boolean;
  onAddWatchlist: (movie: TmdbMovieResult) => void;
}

/**
 * Modal dialog displaying full TMDB synopsis, genres, rating, and watchlist /
 * log actions for the currently selected Explore title.
 */
export function ExploreDetailDialog({
  movie,
  open,
  onOpenChange,
  logHref,
  inWatchlist,
  isWatched,
  isAdding,
  onAddWatchlist,
}: ExploreDetailDialogProps) {
  const posterUrl = movie ? getTmdbPosterUrl(movie.posterPath, "w342") : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto bg-background p-6 sm:max-w-lg">
        {movie ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-heading text-xl">
                {movie.title}
              </DialogTitle>
              <DialogDescription>
                {[
                  movie.originalTitle && movie.originalTitle !== movie.title
                    ? movie.originalTitle
                    : null,
                  movie.year ? String(movie.year) : null,
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 sm:flex-row">
              {posterUrl ? (
                <div className="relative mx-auto aspect-[2/3] w-32 shrink-0 overflow-hidden rounded-lg border border-border bg-muted sm:mx-0">
                  <Image
                    src={posterUrl}
                    alt={movie.title}
                    fill
                    unoptimized
                    sizes="128px"
                    className="object-cover"
                  />
                </div>
              ) : null}

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {movie.mediaType === "tv" ? (
                    <Badge variant="default" className="text-xs">
                      {COPY.explore.seriesBadge}
                    </Badge>
                  ) : null}
                  {movie.tmdbRating != null ? (
                    <TmdbRatingBadge rating={movie.tmdbRating} size="sm" />
                  ) : null}
                  {isWatched ? (
                    <Badge variant="secondary" className="gap-1">
                      <Check className="size-3" aria-hidden="true" />
                      <span>{COPY.explore.watchedBadge}</span>
                    </Badge>
                  ) : null}
                </div>

                {movie.genres.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {movie.genres.map((genre) => (
                      <Badge
                        key={genre}
                        variant="secondary"
                        className="font-normal"
                      >
                        {genre}
                      </Badge>
                    ))}
                  </div>
                ) : null}

                <p className="text-sm leading-relaxed text-muted-foreground">
                  {movie.overview ?? COPY.explore.noSynopsis}
                </p>
              </div>
            </div>

            <DialogFooter className="mt-2 gap-2">
              <Button
                type="button"
                variant={inWatchlist ? "secondary" : "outline"}
                disabled={inWatchlist || isAdding}
                onClick={() => onAddWatchlist(movie)}
                className="gap-1.5"
              >
                {isAdding ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>{COPY.explore.addingWatchlist}</span>
                  </>
                ) : inWatchlist ? (
                  <>
                    <BookmarkCheck className="size-4" aria-hidden="true" />
                    <span>{COPY.explore.inWatchlist}</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="size-4" aria-hidden="true" />
                    <span>{COPY.explore.addWatchlist}</span>
                  </>
                )}
              </Button>

              <Button asChild className="gap-1.5">
                <Link href={logHref}>
                  <PlusCircle className="size-4" aria-hidden="true" />
                  <span>{COPY.explore.logMovie}</span>
                </Link>
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
