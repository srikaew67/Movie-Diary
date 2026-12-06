import Image from "next/image";
import Link from "next/link";
import { Calendar, Film, Lock, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatWatchedDate } from "@/lib/date";
import type { DiaryRatingView } from "@/lib/entries";
import { getDictionary, type Locale } from "@/lib/i18n";
import type { OnThisDayEntry } from "@/lib/recap";
import { getTmdbPosterUrl } from "@/lib/tmdb";
import { resolveAccentColor } from "@/lib/utils";

export interface OnThisDayBannerProps {
  entries: OnThisDayEntry[];
  locale?: Locale;
}

function formatYearsAgo(yearsAgo: number, locale: Locale): string {
  const dict = getDictionary(locale);
  return yearsAgo === 1
    ? dict.home.yearAgo
    : `${yearsAgo} ${dict.home.yearsAgo}`;
}

function MemoryRatingPill({
  label,
  rating,
  fallbackColor,
  hiddenLabel,
}: {
  label: string;
  rating: DiaryRatingView | null;
  fallbackColor: string;
  hiddenLabel: string;
}) {
  if (!rating) {
    return null;
  }

  const isHidden = Boolean(rating.isHidden);
  const visibleScore =
    !isHidden && rating.score !== null && rating.score !== undefined
      ? rating.score
      : null;

  if (!isHidden && visibleScore === null) {
    return null;
  }

  const dotColor = resolveAccentColor(
    rating.profile?.accent_color,
    fallbackColor,
  );

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-background/80 px-2 py-0.5 text-xs">
      <span
        aria-hidden="true"
        className="size-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: dotColor }}
      />
      <span className="text-muted-foreground">{label}:</span>
      {isHidden ? (
        <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
          <Lock className="size-3" aria-hidden="true" />
          <span>{hiddenLabel}</span>
        </span>
      ) : (
        <strong className="font-heading font-semibold text-foreground tabular-nums">
          {visibleScore!.toFixed(1)}
        </strong>
      )}
    </span>
  );
}

/**
 * Displays prior-year cinema memories watched on today's calendar month and day.
 * Returns `null` when no matching memories exist and strictly hides blind scores.
 */
export function OnThisDayBanner({
  entries,
  locale = "en",
}: OnThisDayBannerProps) {
  if (entries.length === 0) {
    return null;
  }

  const dict = getDictionary(locale);

  return (
    <section
      aria-label="On this day memories"
      className="rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/8 via-card to-secondary/45 p-4 shadow-xs sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-heading text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {dict.home.onThisDay}
            </h2>
            <p className="text-xs text-muted-foreground">
              {locale === "th"
                ? "ความทรงจำจากวันนี้ในปีที่ผ่านมา"
                : "Screenings from this date in years past"}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {entries.map(({ entry, yearsAgo }) => {
          const tmdbPosterUrl = getTmdbPosterUrl(entry.movie.poster_path, "w342");
          const posterUrl = tmdbPosterUrl ?? entry.posterSignedUrl ?? null;
          const isSignedPoster = !tmdbPosterUrl && Boolean(entry.posterSignedUrl);
          const myLabel =
            entry.myRating?.profile?.display_name?.trim() ||
            dict.entryDetail.youFallback;
          const partnerLabel =
            entry.partnerRating?.profile?.display_name?.trim() ||
            dict.entryDetail.coViewerFallback;

          return (
            <Link
              key={entry.id}
              href={`/entries/${entry.id}`}
              className="group flex items-center gap-3.5 rounded-xl border border-border/80 bg-card/90 p-3 transition-all hover:border-primary/45 hover:shadow-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {posterUrl ? (
                <div className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-lg border border-border/70 bg-muted">
                  <Image
                    src={posterUrl}
                    alt={`${entry.movie.title} poster`}
                    fill
                    unoptimized={isSignedPoster}
                    sizes="56px"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
              ) : (
                <div
                  aria-hidden="true"
                  className="flex aspect-[2/3] w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-border/80 bg-secondary/45 text-primary/70"
                >
                  <Film className="size-5" aria-hidden="true" />
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="text-[11px] font-semibold">
                    {formatYearsAgo(yearsAgo, locale)}
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="size-3" aria-hidden="true" />
                    <span>{formatWatchedDate(entry.watched_on, locale)}</span>
                  </span>
                </div>

                <p className="truncate font-heading text-sm font-semibold text-foreground transition-colors group-hover:text-primary sm:text-base">
                  {entry.movie.title}
                  {entry.movie.year ? (
                    <span className="ml-1.5 font-sans text-xs font-normal text-muted-foreground tabular-nums">
                      ({entry.movie.year})
                    </span>
                  ) : null}
                </p>

                <div className="flex flex-wrap items-center gap-1.5">
                  <MemoryRatingPill
                    label={myLabel}
                    rating={entry.myRating}
                    fallbackColor="#a84b2f"
                    hiddenLabel={dict.entryCard.hidden}
                  />
                  <MemoryRatingPill
                    label={partnerLabel}
                    rating={entry.partnerRating}
                    fallbackColor="#4A7C7C"
                    hiddenLabel={dict.entryCard.hidden}
                  />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
