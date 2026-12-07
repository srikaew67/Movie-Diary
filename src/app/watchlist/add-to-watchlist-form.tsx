"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { BookmarkPlus, Film, Loader2, PenLine, Search } from "lucide-react";

import { addToWatchlistAction } from "@/app/watchlist/actions";
import { useI18n } from "@/components/i18n-provider";
import { TmdbRatingBadge } from "@/components/imdb-badge";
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

type AddMode = "tmdb" | "manual";

function SearchPosterThumb({
  posterPath,
  title,
}: {
  posterPath: string | null | undefined;
  title: string;
}) {
  const posterUrl = getTmdbPosterUrl(posterPath, "w342");
  if (!posterUrl) {
    return (
      <div className="flex h-20 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-muted/60 text-muted-foreground">
        <Film className="size-4" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-border/80 bg-muted">
      <Image
        src={posterUrl}
        alt={`${title} poster`}
        fill
        unoptimized
        sizes="56px"
        className="object-cover"
      />
    </div>
  );
}

/**
 * Interactive watchlist adder supporting TMDB search, automatic or user-triggered
 * manual movie fallback, and an optional recommendation note.
 */
export function AddToWatchlistForm() {
  const { locale, dict } = useI18n();
  const router = useRouter();
  const [mode, setMode] = React.useState<AddMode>("tmdb");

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
    React.useState<TmdbMovieResult | null>(null);

  // Manual movie state
  const [manualTitle, setManualTitle] = React.useState("");
  const [manualYear, setManualYear] = React.useState("");
  const [manualGenres, setManualGenres] = React.useState("");

  // Note + submit state
  const [note, setNote] = React.useState("");
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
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
    setStatusMessage(null);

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

  const resetFormAfterSuccess = (addedTitle: string) => {
    setSelectedTmdbMovie(null);
    setSearchQuery("");
    setSearchResults([]);
    setHasSearched(false);
    setManualTitle("");
    setManualYear("");
    setManualGenres("");
    setNote("");
    setFallbackNotice(null);
    setMode("tmdb");
    setStatusMessage(`Added "${addedTitle}" to your watchlist.`);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setStatusMessage(null);

    if (mode === "tmdb" && !selectedTmdbMovie) {
      setSubmitError(
        "Please select a movie from search results or switch to manual entry.",
      );
      return;
    }

    let manualMovie = null;
    let addedTitle = selectedTmdbMovie?.title ?? "";

    if (mode === "manual") {
      const trimmedTitle = manualTitle.trim();
      if (!trimmedTitle) {
        setSubmitError("Please enter a movie title.");
        return;
      }

      const parsedYear = manualYear.trim() ? Number(manualYear.trim()) : null;
      const genres = manualGenres
        .split(",")
        .map((genre) => genre.trim())
        .filter((genre) => genre.length > 0);

      manualMovie = {
        title: trimmedTitle,
        year: parsedYear,
        genres: genres.length > 0 ? genres : null,
      };
      addedTitle = trimmedTitle;
    }

    startTransition(async () => {
      const result = await addToWatchlistAction({
        tmdbMovie: mode === "tmdb" ? selectedTmdbMovie : null,
        manualMovie,
        note,
      });

      if (result.error) {
        setSubmitError(result.error);
        return;
      }

      resetFormAfterSuccess(addedTitle);
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Add to watchlist</CardTitle>
            <CardDescription>
              Search TMDB or add a film manually for your next movie night.
            </CardDescription>
          </div>
          {mode !== "manual" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedTmdbMovie(null);
                setSubmitError(null);
                setMode("manual");
              }}
            >
              <PenLine className="size-3.5" aria-hidden="true" />
              <span>Enter manually</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFallbackNotice(null);
                setSubmitError(null);
                setMode("tmdb");
              }}
            >
              <Search className="size-3.5" aria-hidden="true" />
              <span>Search TMDB</span>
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

        {statusMessage ? (
          <div
            role="status"
            className="rounded-lg border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-sm text-foreground"
          >
            {statusMessage}
          </div>
        ) : null}

        {mode === "tmdb" && selectedTmdbMovie ? (
          <div className="flex items-start gap-3.5 rounded-xl border border-primary/30 bg-primary/5 p-3.5">
            <SearchPosterThumb
              posterPath={selectedTmdbMovie.posterPath}
              title={selectedTmdbMovie.title}
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium tracking-wide text-primary uppercase">
                    Selected from TMDB
                  </p>
                  <h3 className="font-heading text-lg font-semibold leading-snug">
                    {selectedTmdbMovie.title}
                    {selectedTmdbMovie.year ? (
                      <span className="ml-1.5 font-sans text-sm font-normal text-muted-foreground">
                        ({selectedTmdbMovie.year})
                      </span>
                    ) : null}
                  </h3>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedTmdbMovie(null)}
                >
                  Change
                </Button>
              </div>
              {selectedTmdbMovie.genres.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {selectedTmdbMovie.genres.slice(0, 4).map((genre) => (
                    <Badge key={genre} variant="secondary">
                      {genre}
                    </Badge>
                  ))}
                </div>
              ) : null}
              {selectedTmdbMovie.overview ? (
                <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                  {selectedTmdbMovie.overview}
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
                placeholder={dict.watchlist.searchPlaceholder}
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
                className="max-h-72 space-y-2 overflow-y-auto pr-1"
              >
                {searchResults.map((movie) => (
                  <li key={`${movie.mediaType ?? "movie"}-${movie.tmdbId}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTmdbMovie(movie);
                        setSubmitError(null);
                      }}
                      className="flex w-full items-start gap-3 rounded-xl border border-border bg-background/70 p-2.5 text-left transition-colors hover:border-primary/50 hover:bg-secondary/50"
                    >
                      <SearchPosterThumb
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
                No matching movies found on TMDB. Try another search or enter
                the details manually.
              </p>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="watchlist-manual-title">Movie title *</Label>
              <Input
                id="watchlist-manual-title"
                value={manualTitle}
                onChange={(event) => setManualTitle(event.target.value)}
                placeholder="e.g. Past Lives"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="watchlist-manual-year">Release year</Label>
              <Input
                id="watchlist-manual-year"
                type="number"
                min={1888}
                max={2100}
                value={manualYear}
                onChange={(event) => setManualYear(event.target.value)}
                placeholder="2023"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="watchlist-manual-genres">
                Genres (comma-separated)
              </Label>
              <Input
                id="watchlist-manual-genres"
                value={manualGenres}
                onChange={(event) => setManualGenres(event.target.value)}
                placeholder="Drama, Romance"
              />
            </div>
          </div>
        )}

        {(mode === "manual" || selectedTmdbMovie) && (
          <form onSubmit={handleSubmit} className="space-y-3 border-t border-border/70 pt-3">
            <div className="space-y-1.5">
              <Label htmlFor="watchlist-note">{dict.watchlist.noteLabel}</Label>
              <Textarea
                id="watchlist-note"
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={dict.watchlist.notePlaceholder}
              />
            </div>

            {submitError ? (
              <p role="alert" className="text-sm text-destructive">
                {submitError}
              </p>
            ) : null}

            <div className="flex justify-end">
              <Button type="submit" disabled={isPending} className="gap-1.5">
                {isPending ? (
                  <Loader2
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <BookmarkPlus className="size-4" aria-hidden="true" />
                )}
                <span>
                  {isPending
                    ? dict.watchlist.adding
                    : dict.watchlist.addToWatchlist}
                </span>
              </Button>
            </div>
          </form>
        )}

        {mode === "tmdb" && !selectedTmdbMovie && submitError ? (
          <p role="alert" className="text-sm text-destructive">
            {submitError}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
