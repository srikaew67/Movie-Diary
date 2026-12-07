"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  EyeOff,
  Film,
  Loader2,
  MapPin,
  PenLine,
  Search,
  Sparkles,
} from "lucide-react";

import { createEntryAction } from "@/app/entries/actions";
import { useI18n } from "@/components/i18n-provider";
import { TmdbRatingBadge } from "@/components/imdb-badge";
import {
  PhotoUploader,
  type UploadedPhotoItem,
} from "@/components/photo-uploader";
import { RatingInput } from "@/components/rating-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getTmdbPosterUrl, type TmdbMovieResult } from "@/lib/tmdb";
import type { Movie } from "@/types/database";

export interface NewEntryFormProps {
  initialWatchedOn: string;
  preselectedMovie?: Movie | null;
  preselectedPosterSignedUrl?: string | null;
  initialTmdbMovie?: TmdbMovieResult | null;
  watchlistId?: string | null;
  inDialog?: boolean;
  onCancel?: () => void;
}

type MovieSelectionMode = "preselected" | "tmdb" | "manual";

function PosterThumb({
  posterPath,
  signedPosterUrl = null,
  title,
  className = "h-24 w-16",
}: {
  posterPath: string | null | undefined;
  signedPosterUrl?: string | null;
  title: string;
  className?: string;
}) {
  const tmdbPosterUrl = getTmdbPosterUrl(posterPath, "w342");
  const posterUrl = tmdbPosterUrl ?? signedPosterUrl ?? null;
  const isSignedPoster = !tmdbPosterUrl && Boolean(signedPosterUrl);
  if (!posterUrl) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-muted/60 text-muted-foreground ${className}`}
      >
        <Film className="size-5" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg border border-border/80 bg-muted ${className}`}
    >
      <Image
        src={posterUrl}
        alt={`${title} poster`}
        fill
        unoptimized={isSignedPoster}
        sizes="80px"
        className="object-cover"
      />
    </div>
  );
}

/**
 * Interactive diary entry creation form supporting TMDB search, automatic or
 * user-triggered manual movie fallback, preselected rewatch/watchlist movies,
 * private poster/photo uploads, and optional initial rating.
 */
export function NewEntryForm({
  initialWatchedOn,
  preselectedMovie = null,
  preselectedPosterSignedUrl = null,
  initialTmdbMovie = null,
  watchlistId = null,
  inDialog = false,
  onCancel,
}: NewEntryFormProps) {
  const { locale, dict } = useI18n();
  const [mode, setMode] = React.useState<MovieSelectionMode>(
    preselectedMovie ? "preselected" : "tmdb",
  );

  // TMDB search state
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<TmdbMovieResult[]>(
    [],
  );
  const [isSearching, setIsSearching] = React.useState(false);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [hasSearched, setHasSearched] = React.useState(false);
  const [fallbackNotice, setFallbackNotice] = React.useState<string | null>(
    null,
  );
  const [selectedTmdbMovie, setSelectedTmdbMovie] =
    React.useState<TmdbMovieResult | null>(initialTmdbMovie);

  // Manual movie state
  const [manualTitle, setManualTitle] = React.useState("");
  const [manualYear, setManualYear] = React.useState("");
  const [manualRuntime, setManualRuntime] = React.useState("");
  const [manualGenres, setManualGenres] = React.useState("");
  const [manualOverview, setManualOverview] = React.useState("");
  const [manualPoster, setManualPoster] = React.useState<UploadedPhotoItem[]>(
    [],
  );
  const [isUploadingPoster, setIsUploadingPoster] = React.useState(false);

  // Entry metadata state
  const [watchedOn, setWatchedOn] = React.useState(initialWatchedOn);
  const [watchedWhere, setWatchedWhere] = React.useState("");
  const [occasion, setOccasion] = React.useState("");
  const [sharedNote, setSharedNote] = React.useState("");
  const [blindRating, setBlindRating] = React.useState(false);

  // Entry memory photos state
  const [entryPhotos, setEntryPhotos] = React.useState<UploadedPhotoItem[]>([]);
  const [isUploadingPhotos, setIsUploadingPhotos] = React.useState(false);

  // Optional initial rating state
  const [score, setScore] = React.useState<number | null>(null);
  const [ratingNote, setRatingNote] = React.useState("");

  // Submit state
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const handleTmdbSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setHasSearched(false);
      setSearchError(null);
      return;
    }

    setIsSearching(true);
    setSearchError(null);
    setFallbackNotice(null);

    try {
      const response = await fetch(
        `/api/tmdb/search?q=${encodeURIComponent(trimmed)}&lang=${locale}&type=all`,
      );
      const data = (await response.json().catch(() => ({}))) as {
        results?: TmdbMovieResult[];
        error?: string;
        fallbackToManual?: boolean;
      };

      if (response.status === 503 || data.fallbackToManual) {
        setFallbackNotice(
          "TMDB search is unavailable right now — enter the movie details manually below.",
        );
        setManualTitle(trimmed);
        setMode("manual");
        setSearchResults([]);
        return;
      }

      if (!response.ok) {
        setSearchError(data.error ?? "Could not search TMDB right now.");
        return;
      }

      setSearchResults(Array.isArray(data.results) ? data.results : []);
      setHasSearched(true);
    } catch {
      setFallbackNotice(
        "Could not reach TMDB search — enter the movie details manually below.",
      );
      setManualTitle(trimmed);
      setMode("manual");
    } finally {
      setIsSearching(false);
    }
  };

  const handleEntrySubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (mode === "tmdb" && !selectedTmdbMovie) {
      setSubmitError(
        "Please select a movie from search results or switch to manual entry.",
      );
      return;
    }

    let manualPayload = null;
    if (mode === "manual") {
      if (!manualTitle.trim()) {
        setSubmitError("Please enter a movie title.");
        return;
      }
      const parsedYear = manualYear.trim() ? Number(manualYear.trim()) : null;
      const parsedRuntime = manualRuntime.trim()
        ? Number(manualRuntime.trim())
        : null;
      const genres = manualGenres
        .split(",")
        .map((g) => g.trim())
        .filter((g) => g.length > 0);

      manualPayload = {
        title: manualTitle.trim(),
        year: parsedYear,
        runtimeMin: parsedRuntime,
        genres: genres.length > 0 ? genres : null,
        overview: manualOverview.trim() || null,
        posterStoragePath: manualPoster[0]?.storage_path ?? null,
      };
    }

    startTransition(async () => {
      const result = await createEntryAction({
        movie_id:
          mode === "preselected" && preselectedMovie
            ? preselectedMovie.id
            : undefined,
        watchlist_id: mode === "preselected" ? watchlistId : null,
        tmdbMovie: mode === "tmdb" ? selectedTmdbMovie : null,
        manualMovie: manualPayload,
        watched_on: watchedOn,
        watched_where: watchedWhere,
        occasion,
        shared_note: sharedNote,
        blind_rating: blindRating,
        score,
        rating_note: ratingNote,
        photos: entryPhotos.map((photo) => ({
          storage_path: photo.storage_path,
          caption: photo.caption.trim() || null,
        })),
      });

      if (result?.error) {
        setSubmitError(result.error);
      }
    });
  };

  const activeMovieCard =
    mode === "preselected" && preselectedMovie
      ? {
          title: preselectedMovie.title,
          year: preselectedMovie.year,
          genres: preselectedMovie.genres ?? [],
          overview: preselectedMovie.overview,
          posterPath: preselectedMovie.poster_path,
          signedPosterUrl: preselectedPosterSignedUrl,
          subtitle: watchlistId ? "From your watchlist" : "Selected from diary",
        }
      : mode === "tmdb" && selectedTmdbMovie
        ? {
            title: selectedTmdbMovie.title,
            year: selectedTmdbMovie.year,
            genres: selectedTmdbMovie.genres,
            overview: selectedTmdbMovie.overview,
            posterPath: selectedTmdbMovie.posterPath,
            signedPosterUrl: null,
            subtitle: "Selected from TMDB",
          }
        : null;

  return (
    <div className={inDialog ? "space-y-6" : "mx-auto max-w-2xl space-y-6"}>
      {!inDialog ? (
        <div className="flex items-center justify-between gap-4">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>{dict.entryDetail.backToDiary}</span>
            </Link>
            <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight">
              {dict.entryForm.logTitle}
            </h1>
            <p className="text-sm text-muted-foreground">
              {dict.entryForm.logSubtitle}
            </p>
          </div>
        </div>
      ) : null}

      {/* Step 1: Movie selection */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{dict.entryForm.step1Title}</CardTitle>
              <CardDescription>{dict.entryForm.step1Desc}</CardDescription>
            </div>
            {mode !== "manual" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedTmdbMovie(null);
                  setMode("manual");
                }}
              >
                <PenLine className="size-3.5" aria-hidden="true" />
                <span>{dict.entryForm.enterManually}</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFallbackNotice(null);
                  setMode("tmdb");
                }}
              >
                <Search className="size-3.5" aria-hidden="true" />
                <span>{dict.entryForm.searchBtn} TMDB</span>
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {fallbackNotice ? (
            <div
              role="status"
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-sm text-foreground"
            >
              {fallbackNotice}
            </div>
          ) : null}

          {activeMovieCard ? (
            <div className="flex items-start gap-4 rounded-xl border border-primary/30 bg-primary/5 p-3.5">
              <PosterThumb
                posterPath={activeMovieCard.posterPath}
                signedPosterUrl={activeMovieCard.signedPosterUrl}
                title={activeMovieCard.title}
                className="h-28 w-20"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium tracking-wide text-primary uppercase">
                      {activeMovieCard.subtitle}
                    </p>
                    <h2 className="font-heading text-lg font-semibold leading-snug">
                      {activeMovieCard.title}
                      {activeMovieCard.year ? (
                        <span className="ml-1.5 font-sans text-sm font-normal text-muted-foreground">
                          ({activeMovieCard.year})
                        </span>
                      ) : null}
                    </h2>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedTmdbMovie(null);
                      setMode("tmdb");
                    }}
                  >
                    {dict.entryForm.changeFilm}
                  </Button>
                </div>
                {activeMovieCard.genres.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {activeMovieCard.genres.slice(0, 4).map((genre) => (
                      <Badge key={genre} variant="secondary">
                        {genre}
                      </Badge>
                    ))}
                  </div>
                ) : null}
                {activeMovieCard.overview ? (
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {activeMovieCard.overview}
                  </p>
                ) : null}
              </div>
            </div>
          ) : mode === "tmdb" ? (
            <div className="space-y-3">
              <form onSubmit={handleTmdbSearch} className="flex gap-2">
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder={dict.entryForm.searchPlaceholder}
                  aria-label="Search TMDB movies"
                  className="h-10"
                />
                <Button
                  type="submit"
                  disabled={isSearching}
                  className="h-10 px-4"
                >
                  {isSearching ? (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Search className="size-4" aria-hidden="true" />
                  )}
                  <span>{dict.entryForm.searchBtn}</span>
                </Button>
              </form>

              {searchError ? (
                <p role="alert" className="text-sm text-destructive">
                  {searchError}
                </p>
              ) : null}

              {searchResults.length > 0 ? (
                <ul
                  aria-label="TMDB search results"
                  className="max-h-80 space-y-2 overflow-y-auto pr-1"
                >
                  {searchResults.map((movie) => (
                    <li key={`${movie.mediaType ?? "movie"}-${movie.tmdbId}`}>
                      <button
                        type="button"
                        onClick={() => setSelectedTmdbMovie(movie)}
                        className="flex w-full items-start gap-3 rounded-xl border border-border bg-background/70 p-2.5 text-left transition-colors hover:border-primary/50 hover:bg-secondary/50"
                      >
                        <PosterThumb
                          posterPath={movie.posterPath}
                          title={movie.title}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-heading text-base font-medium text-foreground">
                              {movie.title}
                            </span>
                            {movie.mediaType === "tv" ? (
                              <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                                {dict.entryCard.seriesBadge}
                              </Badge>
                            ) : null}
                            {movie.year ? (
                              <span className="text-xs text-muted-foreground">
                                {movie.year}
                              </span>
                            ) : null}
                            <TmdbRatingBadge
                              rating={movie.tmdbRating}
                              size="xs"
                            />
                          </div>
                          {movie.genres.length > 0 ? (
                            <p className="text-xs text-muted-foreground">
                              {movie.genres.slice(0, 3).join(" · ")}
                            </p>
                          ) : null}
                          {movie.overview ? (
                            <p className="line-clamp-2 text-xs text-muted-foreground/90">
                              {movie.overview}
                            </p>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : hasSearched && !isSearching ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                  {dict.entryForm.noTmdbResults}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="manual-title">
                  {dict.entryForm.movieTitleLabel} *
                </Label>
                <Input
                  id="manual-title"
                  value={manualTitle}
                  onChange={(event) => setManualTitle(event.target.value)}
                  placeholder="e.g. In the Mood for Love"
                  required={mode === "manual"}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="manual-year">{dict.entryForm.yearLabel}</Label>
                <Input
                  id="manual-year"
                  type="number"
                  min={1888}
                  max={2100}
                  value={manualYear}
                  onChange={(event) => setManualYear(event.target.value)}
                  placeholder="2000"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="manual-runtime">
                  {dict.entryForm.runtimeLabel}
                </Label>
                <Input
                  id="manual-runtime"
                  type="number"
                  min={1}
                  max={2000}
                  value={manualRuntime}
                  onChange={(event) => setManualRuntime(event.target.value)}
                  placeholder="98"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="manual-genres">
                  {dict.entryForm.genresLabel}
                </Label>
                <Input
                  id="manual-genres"
                  value={manualGenres}
                  onChange={(event) => setManualGenres(event.target.value)}
                  placeholder="Drama, Romance"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="manual-overview">
                  {dict.entryForm.overviewLabel}
                </Label>
                <Textarea
                  id="manual-overview"
                  rows={2}
                  value={manualOverview}
                  onChange={(event) => setManualOverview(event.target.value)}
                  placeholder={dict.entryForm.overviewPlaceholder}
                />
              </div>

              <div className="sm:col-span-2">
                <PhotoUploader
                  mode="poster"
                  maxFiles={1}
                  value={manualPoster}
                  onChange={setManualPoster}
                  onUploadingChange={setIsUploadingPoster}
                  disabled={isPending}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 2 & 3: Diary details + optional initial rating */}
      <form onSubmit={handleEntrySubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{dict.entryForm.step2Title}</CardTitle>
            <CardDescription>{dict.entryForm.logSubtitle}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="watched-on"
                  className="inline-flex items-center gap-1.5"
                >
                  <Calendar className="size-3.5" aria-hidden="true" />
                  <span>{dict.entryForm.watchedOnLabel} *</span>
                </Label>
                <Input
                  id="watched-on"
                  name="watched_on"
                  type="date"
                  required
                  value={watchedOn}
                  onChange={(event) => setWatchedOn(event.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="watched-where"
                  className="inline-flex items-center gap-1.5"
                >
                  <MapPin className="size-3.5" aria-hidden="true" />
                  <span>{dict.entryForm.watchedWhereLabel}</span>
                </Label>
                <Input
                  id="watched-where"
                  name="watched_where"
                  value={watchedWhere}
                  onChange={(event) => setWatchedWhere(event.target.value)}
                  placeholder={dict.entryForm.watchedWherePlaceholder}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="occasion"
                className="inline-flex items-center gap-1.5"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                <span>{dict.entryForm.occasionLabel}</span>
              </Label>
              <Input
                id="occasion"
                name="occasion"
                value={occasion}
                onChange={(event) => setOccasion(event.target.value)}
                placeholder={dict.entryForm.occasionPlaceholder}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="shared-note">
                {dict.entryForm.sharedNoteLabel}
              </Label>
              <Textarea
                id="shared-note"
                name="shared_note"
                rows={3}
                value={sharedNote}
                onChange={(event) => setSharedNote(event.target.value)}
                placeholder={dict.entryForm.sharedNotePlaceholder}
              />
            </div>

            <label
              htmlFor="blind-rating"
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/80 bg-muted/40 p-3.5 transition-colors hover:bg-muted/70"
            >
              <input
                id="blind-rating"
                name="blind_rating"
                type="checkbox"
                checked={blindRating}
                onChange={(event) => setBlindRating(event.target.checked)}
                className="mt-1 size-4 accent-primary"
              />
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <EyeOff className="size-3.5 text-primary" aria-hidden="true" />
                  <span>{dict.entryForm.blindRatingLabel}</span>
                </span>
                <p className="text-xs text-muted-foreground">
                  {dict.entryForm.blindRatingDesc}
                </p>
              </div>
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{dict.entryForm.step3Title}</CardTitle>
            <CardDescription>{dict.entryForm.step3Desc}</CardDescription>
          </CardHeader>
          <CardContent>
            <PhotoUploader
              mode="entry"
              maxFiles={5}
              value={entryPhotos}
              onChange={setEntryPhotos}
              onUploadingChange={setIsUploadingPhotos}
              disabled={isPending}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{dict.entryForm.step4Title}</CardTitle>
            <CardDescription>{dict.entryForm.step4Desc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <RatingInput
              value={score}
              onChange={setScore}
              allowClear
              name="score"
              label={dict.ratingForm.yourScore}
            />

            <div className="space-y-1.5">
              <Label htmlFor="rating-note">
                {dict.ratingForm.yourPersonalNote}
              </Label>
              <Textarea
                id="rating-note"
                name="rating_note"
                rows={3}
                value={ratingNote}
                onChange={(event) => setRatingNote(event.target.value)}
                placeholder={dict.ratingForm.notePlaceholder}
              />
            </div>
          </CardContent>
        </Card>

        {submitError ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {submitError}
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-3">
          {onCancel ? (
            <Button type="button" variant="outline" onClick={onCancel}>
              {dict.entryForm.cancel}
            </Button>
          ) : (
            <Button type="button" variant="outline" asChild>
              <Link href="/">{dict.entryForm.cancel}</Link>
            </Button>
          )}
          <Button
            type="submit"
            disabled={isPending || isUploadingPoster || isUploadingPhotos}
            className="min-w-36"
          >
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>{dict.entryForm.saving}</span>
              </>
            ) : (
              <span>{dict.entryForm.saveEntry}</span>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
