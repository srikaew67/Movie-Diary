"use client";

import Image from "next/image";
import Link from "next/link";
import { Calendar, Film, Lock, MapPin, Sparkles } from "lucide-react";

import { useI18n } from "@/components/i18n-provider";
import { TmdbRatingBadge } from "@/components/imdb-badge";
import { ProfileAvatar } from "@/components/profile-avatar";
import { StarRatingDisplay } from "@/components/star-rating-display";
import { Badge } from "@/components/ui/badge";
import { formatWatchedDate } from "@/lib/date";
import type { DiaryEntry, DiaryRatingView, EntryProfile } from "@/lib/entries";
import { getTmdbPosterUrl } from "@/lib/tmdb";
import { cn, resolveAccentColor } from "@/lib/utils";

export interface EntryCardProps {
  entry: DiaryEntry;
  view?: "grid" | "list";
}

interface RatingBadgeProps {
  testId?: string;
  label: string;
  rating: DiaryRatingView | null;
  fallbackProfile?: EntryProfile | null;
  fallbackColor: string;
  variantClassName: string;
  scoreClassName: string;
  hiddenLabel: string;
}

function RatingBadge({
  testId,
  label,
  rating,
  fallbackProfile,
  fallbackColor,
  variantClassName,
  scoreClassName,
  hiddenLabel,
}: RatingBadgeProps) {
  const isHidden = Boolean(rating?.isHidden);
  const visibleScore =
    !isHidden &&
    rating !== null &&
    rating.score !== null &&
    rating.score !== undefined
      ? rating.score
      : null;
  const resolvedProfile = rating?.profile ?? fallbackProfile;
  const dotColor = resolveAccentColor(
    resolvedProfile?.accent_color,
    fallbackColor,
  );

  return (
    <div
      data-testid={testId}
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs",
        variantClassName,
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <ProfileAvatar
          name={label}
          avatarUrl={resolvedProfile?.avatarSignedUrl}
          accentColor={dotColor}
          fallbackColor={fallbackColor}
          size="xs"
        />
        <span className="truncate font-medium">{label}</span>
      </span>

      <span className="flex shrink-0 items-center gap-1.5">
        <StarRatingDisplay score={visibleScore} size="xs" />
        {isHidden ? (
          <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
            <Lock className="size-3" aria-hidden="true" />
            <span>{hiddenLabel}</span>
          </span>
        ) : visibleScore !== null ? (
          <span
            className={cn(
              "font-heading text-xs font-semibold tabular-nums",
              scoreClassName,
            )}
          >
            {visibleScore.toFixed(1)}
          </span>
        ) : (
          <span className="font-medium text-muted-foreground">—</span>
        )}
      </span>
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

function resolveOwnerPartnerRatings(entry: DiaryEntry): {
  ownerRating: DiaryRatingView | null;
  partnerRoleRating: DiaryRatingView | null;
} {
  if (entry.ownerUserId) {
    const candidates = [
      entry.myRating,
      entry.partnerRating,
      ...entry.ratings,
    ].filter((r): r is DiaryRatingView => r !== null);

    const ownerRating =
      candidates.find((r) => r.user_id === entry.ownerUserId) ?? null;
    const partnerRoleRating =
      (entry.partnerUserId
        ? candidates.find((r) => r.user_id === entry.partnerUserId)
        : candidates.find((r) => r.user_id !== entry.ownerUserId)) ?? null;

    return { ownerRating, partnerRoleRating };
  }

  return {
    ownerRating: entry.myRating,
    partnerRoleRating: entry.partnerRating,
  };
}

/**
 * Diary timeline card displaying a watched film's poster, watch metadata,
 * and 2-line owner/partner star ratings (respecting blind-rating hiding).
 */
export function EntryCard({ entry, view = "grid" }: EntryCardProps) {
  const { locale, dict } = useI18n();
  const isList = view === "list";
  const tmdbPosterUrl = getTmdbPosterUrl(entry.movie.poster_path, "w342");
  const posterUrl = tmdbPosterUrl ?? entry.posterSignedUrl ?? null;
  const isSignedPoster = !tmdbPosterUrl && Boolean(entry.posterSignedUrl);
  const formattedDate = formatWatchedDate(entry.watched_on, locale);
  const { ownerRating, partnerRoleRating } = resolveOwnerPartnerRatings(entry);
  const ownerLabel =
    ownerRating?.profile?.display_name?.trim() ||
    entry.ownerProfile?.display_name?.trim() ||
    dict.entryCard.member1;
  const partnerLabel =
    partnerRoleRating?.profile?.display_name?.trim() ||
    entry.partnerProfile?.display_name?.trim() ||
    dict.entryCard.member2;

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

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{formattedDate}</span>
            </p>
            <TmdbRatingBadge rating={entry.movie.tmdb_rating} size="xs" />
          </div>

          {entry.movie.media_type === "tv" ||
          entry.watched_where ||
          entry.occasion ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {entry.movie.media_type === "tv" ? (
                <Badge variant="default" className="text-[11px]">
                  {dict.entryCard.seriesBadge}
                </Badge>
              ) : null}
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

          {isList && entry.movie.overview ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {entry.movie.overview}
            </p>
          ) : null}
        </div>

        <div
          className={cn(
            "flex flex-col gap-1.5 pt-1",
            isList ? "max-w-sm" : "w-full",
          )}
        >
          <RatingBadge
            testId="owner-rating-row"
            label={ownerLabel}
            rating={ownerRating}
            fallbackProfile={entry.ownerProfile}
            fallbackColor="#a84b2f"
            variantClassName="border-primary/25 bg-primary/5"
            scoreClassName="text-primary"
            hiddenLabel={dict.entryCard.hidden}
          />
          <RatingBadge
            testId="partner-rating-row"
            label={partnerLabel}
            rating={partnerRoleRating}
            fallbackProfile={entry.partnerProfile}
            fallbackColor="#4A7C7C"
            variantClassName="border-teal-700/20 bg-teal-700/5 dark:border-teal-400/20 dark:bg-teal-400/5"
            scoreClassName="text-teal-800 dark:text-teal-300"
            hiddenLabel={dict.entryCard.hidden}
          />
        </div>
      </div>
    </Link>
  );
}
