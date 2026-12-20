import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  EyeOff,
  Film,
  MapPin,
  Pencil,
  RefreshCw,
  Sparkles,
} from "lucide-react";

import { DeleteEntryDialog } from "@/app/(app)/entries/[id]/delete-entry-dialog";
import { ImdbLinkBadge, TmdbRatingBadge } from "@/components/imdb-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { COPY } from "@/lib/copy";
import { formatWatchedDate } from "@/lib/date";

export interface EntryHeroProps {
  timeline?: string;
  entryId: string;
  movieId: string;
  movieTitle: string;
  originalTitle: string | null;
  mediaType: "movie" | "tv";
  blindRating: boolean;
  genres: string[];
  year: number | null;
  runtimeMin: number | null;
  tmdbRating: number | null;
  imdbUrl: string | null;
  overview: string | null;
  posterUrl: string | null;
  watchedOn: string;
  watchedWhere: string | null;
  occasion: string | null;
}

/**
 * Top action bar and hero summary card for an individual diary entry.
 */
export function EntryHero({
  timeline,
  entryId,
  movieId,
  movieTitle,
  originalTitle,
  mediaType,
  blindRating,
  genres,
  year,
  runtimeMin,
  tmdbRating,
  imdbUrl,
  overview,
  posterUrl,
  watchedOn,
  watchedWhere,
  occasion,
}: EntryHeroProps) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={timeline === undefined ? "/" : `/${timeline ? "?" + new URLSearchParams(timeline) : ""}#entry-${entryId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{COPY.entryDetail.backToDiary}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/entries/new?movieId=${movieId}`}>
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>{COPY.entryDetail.logRewatch}</span>
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/entries/${entryId}/edit`}>
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>{COPY.entryDetail.edit}</span>
            </Link>
          </Button>
          <DeleteEntryDialog entryId={entryId} movieTitle={movieTitle} />
        </div>
      </div>

      <section className="grid gap-6 rounded-2xl border border-border/90 bg-card p-5 shadow-xs md:grid-cols-[220px_1fr] md:p-7">
        <div className="mx-auto w-44 md:mx-0 md:w-full">
          {posterUrl ? (
            <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-border/80 bg-muted shadow-sm">
              <Image
                src={posterUrl}
                alt={`${movieTitle} poster`}
                fill
                unoptimized
                sizes="(max-width: 768px) 176px, 220px"
                priority
                className="object-cover"
              />
            </div>
          ) : (
            <div className="flex aspect-[2/3] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/60 p-4 text-center text-muted-foreground">
              <Film className="size-8 text-primary/70" aria-hidden="true" />
              <span className="font-heading text-sm font-medium text-foreground">
                {movieTitle}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {mediaType === "tv" ? (
                <Badge variant="default" className="text-xs">
                  {COPY.entryCard.seriesBadge}
                </Badge>
              ) : null}
              {blindRating ? (
                <Badge variant="secondary" className="gap-1">
                  <EyeOff className="size-3" aria-hidden="true" />
                  <span>{COPY.entryForm.blindRatingLabel}</span>
                </Badge>
              ) : null}
              {genres.map((genre) => (
                <Badge key={genre} variant="outline">
                  {genre}
                </Badge>
              ))}
            </div>

            <div>
              <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                {movieTitle}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {originalTitle && originalTitle !== movieTitle ? (
                  <span className="italic">{originalTitle}</span>
                ) : null}
                {year ? <span>{year}</span> : null}
                {runtimeMin ? (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" aria-hidden="true" />
                    {runtimeMin} {COPY.entryDetail.min}
                  </span>
                ) : null}
                <TmdbRatingBadge rating={tmdbRating} size="sm" showScale />
                <ImdbLinkBadge href={imdbUrl} />
              </div>
            </div>

            {overview ? (
              <div className="space-y-1">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {COPY.entryDetail.synopsis}
                </p>
                <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  {overview}
                </p>
              </div>
            ) : null}
          </div>

          <dl className="grid gap-3 rounded-xl border border-dashed border-border bg-background/70 p-3.5 sm:grid-cols-3">
            <div>
              <dt className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                <Calendar className="size-3.5" aria-hidden="true" />
                <span>{COPY.entryDetail.watchedOn}</span>
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatWatchedDate(watchedOn, "en")}
              </dd>
            </div>

            <div>
              <dt className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                <MapPin className="size-3.5" aria-hidden="true" />
                <span>{COPY.entryDetail.where}</span>
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {watchedWhere || "—"}
              </dd>
            </div>

            <div>
              <dt className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                <Sparkles className="size-3.5" aria-hidden="true" />
                <span>{COPY.entryDetail.occasion}</span>
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {occasion || "—"}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </>
  );
}
