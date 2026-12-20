"use client";

import { ExploreTitleInfo } from "./explore-title-info";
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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {movie && (
        <MovieDetailContent movie={movie} isWatched={isWatched}>
          <Button
            type="button"
            variant={inWatchlist ? "secondary" : "outline"}
            disabled={inWatchlist || isAdding}
            onClick={() => onAddWatchlist(movie)}
            className="min-h-11 gap-1.5"
          >
            {isAdding ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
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

          <Button asChild className="min-h-11 gap-1.5">
            <Link href={logHref}>
              <PlusCircle className="size-4" aria-hidden="true" />
              <span>{COPY.explore.logMovie}</span>
            </Link>
          </Button>
        </MovieDetailContent>
      )}
    </Dialog>
  );
}

type DetailMovie =
  TmdbMovieResult | (Omit<TmdbMovieResult, "tmdbId"> & { tmdbId: null });

export function MovieDetailContent({
  movie,
  isWatched = false,
  children,
}: {
  movie: DetailMovie;
  isWatched?: boolean;
  children: React.ReactNode;
}) {
  const posterUrl = getTmdbPosterUrl(movie.posterPath, "w500");
  return (
    <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden bg-background p-0 sm:w-[calc(100%-2rem)] sm:max-w-[52rem]">
      <div
        className="min-h-0 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6"
        tabIndex={0}
      >
        <DialogHeader className="min-w-0 pr-8 wrap-anywhere">
          <DialogTitle className="font-heading text-2xl sm:text-3xl">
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

        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
          {posterUrl ? (
            <div className="relative mx-auto aspect-[2/3] w-[min(52vw,13.5rem)] shrink-0 overflow-hidden rounded-lg border border-border bg-muted sm:mx-0 sm:w-[min(32vw,17rem)]">
              <Image
                src={posterUrl}
                alt={movie.title}
                fill
                loading="eager"
                unoptimized
                sizes="(min-width: 640px) min(32vw, 272px), min(52vw, 216px)"
                className="object-cover"
              />
            </div>
          ) : null}

          <div className="min-w-0 flex-1 space-y-4 wrap-anywhere">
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

            <p className="text-base leading-relaxed text-muted-foreground">
              {movie.overview ?? COPY.explore.noSynopsis}
            </p>
            {movie.tmdbId !== null ? (
              <ExploreTitleInfo
                key={`${movie.mediaType ?? "movie"}:${movie.tmdbId}`}
                movie={movie}
              />
            ) : movie.runtimeMin ? (
              <p>
                {movie.runtimeMin} {COPY.entryDetail.min}
              </p>
            ) : null}
          </div>
        </div>
      </div>
      <DialogFooter className="mx-0 mb-0 shrink-0 sm:px-6">
        {children}
      </DialogFooter>
    </DialogContent>
  );
}
