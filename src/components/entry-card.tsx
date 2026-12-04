import Image from "next/image";
import Link from "next/link";
import { Calendar, Film, Lock, MapPin, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatWatchedDate } from "@/lib/date";
import type { DiaryEntry, DiaryRatingView } from "@/lib/entries";
import { getTmdbPosterUrl } from "@/lib/tmdb";
import { cn, resolveAccentColor } from "@/lib/utils";

export interface EntryCardProps {
  entry: DiaryEntry;
  view?: "grid" | "list";
}

interface RatingBadgeProps {
  label: string;
  rating: DiaryRatingView | null;
  fallbackColor: string;
  variantClassName: string;
  scoreClassName: string;
}

function RatingBadge({
  label,
  rating,
  fallbackColor,
  variantClassName,
  scoreClassName,
}: RatingBadgeProps) {
  const isHidden = Boolean(rating?.isHidden);
  const visibleScore =
    !isHidden &&
    rating !== null &&
    rating.score !== null &&
    rating.score !== undefined
      ? rating.score
      : null;
  const dotColor = resolveAccentColor(
    rating?.profile?.accent_color,
    fallbackColor,
  );

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs",
        variantClassName,
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: dotColor }}
        />
        <span className="truncate font-medium">{label}</span>
      </span>

      {isHidden ? (
        <span className="inline-flex shrink-0 items-center gap-1 font-medium text-muted-foreground">
          <Lock className="size-3" aria-hidden="true" />
          <span>Hidden</span>
        </span>
      ) : visibleScore !== null ? (
        <span
          className={cn(
            "shrink-0 font-heading text-sm font-semibold tabular-nums",
            scoreClassName,
          )}
        >
          {visibleScore.toFixed(1)}
        </span>
      ) : (
        <span className="shrink-0 font-medium text-muted-foreground">—</span>
      )}
    </div>
  );
}

interface PosterMediaProps {
  title: string;
  year: number | null;
  posterUrl: string | null;
  isSignedPoster: boolean;
  view: "grid" | "list";
}

function PosterMedia({
  title,
  year,
  posterUrl,
  isSignedPoster,
  view,
}: PosterMediaProps) {
  const isList = view === "list";

  if (!posterUrl) {
    return (
      <div
        data-testid="poster-fallback"
        aria-hidden="true"
        className={cn(
          "flex flex-col items-center justify-center gap-1.5 border border-dashed border-border/90 bg-secondary/45 text-center text-muted-foreground",
          isList
            ? "aspect-[2/3] w-20 shrink-0 rounded-lg p-2 sm:w-24"
            : "aspect-[2/3] w-full rounded-t-xl border-x-0 border-t-0 p-4",
        )}
      >
        <Film
          className={cn("text-primary/70", isList ? "size-5" : "size-7")}
          aria-hidden="true"
        />
        {!isList ? (
          <div className="space-y-0.5">
            <p className="line-clamp-2 font-heading text-sm font-medium text-foreground">
              {title}
            </p>
            {year ? <p className="text-xs">{year}</p> : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-muted",
        isList
          ? "aspect-[2/3] w-20 shrink-0 rounded-lg border border-border/80 sm:w-24"
          : "aspect-[2/3] w-full rounded-t-xl border-b border-border/70",
      )}
    >
      <Image
        src={posterUrl}
        alt={`${title} poster`}
        fill
        unoptimized={isSignedPoster}
        sizes={
          isList
            ? "96px"
            : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
        }
        className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    </div>
  );
}

/**
 * Diary timeline card displaying a watched film's poster, watch metadata,
 * and side-by-side owner/partner ratings (respecting blind-rating hiding).
 */
export function EntryCard({ entry, view = "grid" }: EntryCardProps) {
  const isList = view === "list";
  const tmdbPosterUrl = getTmdbPosterUrl(entry.movie.poster_path, "w342");
  const posterUrl = tmdbPosterUrl ?? entry.posterSignedUrl ?? null;
  const isSignedPoster = !tmdbPosterUrl && Boolean(entry.posterSignedUrl);
  const formattedDate = formatWatchedDate(entry.watched_on);
  const myLabel = entry.myRating?.profile?.display_name?.trim() || "You";
  const partnerLabel =
    entry.partnerRating?.profile?.display_name?.trim() || "Partner";

  return (
    <Link
      href={`/entries/${entry.id}`}
      data-testid="entry-card"
      data-view={view}
      className={cn(
        "group block rounded-xl border border-border/90 bg-card text-card-foreground shadow-xs transition-all hover:border-primary/45 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        isList ? "flex items-start gap-4 p-3.5 sm:p-4" : "flex flex-col",
      )}
    >
      <PosterMedia
        title={entry.movie.title}
        year={entry.movie.year}
        posterUrl={posterUrl}
        isSignedPoster={isSignedPoster}
        view={view}
      />

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col justify-between gap-3",
          isList ? "py-0.5" : "p-3.5",
        )}
      >
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="line-clamp-2 font-heading text-base font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-lg">
              {entry.movie.title}
            </h3>
            {entry.movie.year ? (
              <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                {entry.movie.year}
              </span>
            ) : null}
          </div>

          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{formattedDate}</span>
          </p>

          {entry.watched_where || entry.occasion ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {entry.watched_where ? (
                <Badge variant="outline" className="max-w-full gap-1 font-normal">
                  <MapPin className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{entry.watched_where}</span>
                </Badge>
              ) : null}
              {entry.occasion ? (
                <Badge
                  variant="secondary"
                  className="max-w-full gap-1 font-normal"
                >
                  <Sparkles className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{entry.occasion}</span>
                </Badge>
              ) : null}
            </div>
          ) : null}
        </div>

        <div
          className={cn(
            "grid gap-2 pt-1",
            isList ? "max-w-sm grid-cols-2" : "grid-cols-2",
          )}
        >
          <RatingBadge
            label={myLabel}
            rating={entry.myRating}
            fallbackColor="#a84b2f"
            variantClassName="border-primary/25 bg-primary/5"
            scoreClassName="text-primary"
          />
          <RatingBadge
            label={partnerLabel}
            rating={entry.partnerRating}
            fallbackColor="#4A7C7C"
            variantClassName="border-teal-700/20 bg-teal-700/5 dark:border-teal-400/20 dark:bg-teal-400/5"
            scoreClassName="text-teal-800 dark:text-teal-300"
          />
        </div>
      </div>
    </Link>
  );
}
