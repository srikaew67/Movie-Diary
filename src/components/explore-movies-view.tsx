"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Film,
  Loader2,
  PlusCircle,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { addToWatchlistAction } from "@/app/watchlist/actions";
import { useI18n } from "@/components/i18n-provider";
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
import { Input } from "@/components/ui/input";
import {
  getTmdbGenres,
  getTmdbPosterUrl,
  localizeTmdbGenres,
  type ExploreCategory,
  type ExploreMediaType,
  type ExploreSort,
  type TmdbExploreResponse,
  type TmdbMovieResult,
} from "@/lib/tmdb";
import { cn } from "@/lib/utils";

export interface ExploreMoviesViewProps {
  initialMovies: TmdbMovieResult[];
  initialPage: number;
  initialTotalPages: number;
  initialWatchlistTmdbIds?: number[];
  initialWatchedTmdbIds?: number[];
  initialWatchlistKeys?: string[];
  initialWatchedKeys?: string[];
  initialError?: string | null;
}

const CATEGORIES: ExploreCategory[] = [
  "trending",
  "now_playing",
  "top_rated",
  "upcoming",
];

const MEDIA_TYPES: ExploreMediaType[] = ["all", "movie", "tv"];

function getMediaKey(movie: Pick<TmdbMovieResult, "tmdbId" | "mediaType">): string {
  return `${movie.mediaType === "tv" ? "tv" : "movie"}:${movie.tmdbId}`;
}

function buildInitialKeySet(keys?: string[], legacyIds?: number[]): Set<string> {
  const result = new Set<string>(keys ?? []);
  for (const id of legacyIds ?? []) {
    result.add(`movie:${id}`);
  }
  return result;
}

function mergeUniqueMovies(
  existing: TmdbMovieResult[],
  incoming: TmdbMovieResult[],
): TmdbMovieResult[] {
  const seen = new Set(existing.map(getMediaKey));
  const merged = [...existing];
  for (const movie of incoming) {
    const key = getMediaKey(movie);
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(movie);
    }
  }
  return merged;
}

function getLogEntryHref(movie: Pick<TmdbMovieResult, "tmdbId" | "mediaType">): string {
  return movie.mediaType === "tv"
    ? `/entries/new?tmdbId=${movie.tmdbId}&type=tv`
    : `/entries/new?tmdbId=${movie.tmdbId}`;
}

export function ExploreMoviesView({
  initialMovies,
  initialPage,
  initialTotalPages,
  initialWatchlistTmdbIds,
  initialWatchedTmdbIds,
  initialWatchlistKeys,
  initialWatchedKeys,
  initialError = null,
}: ExploreMoviesViewProps) {
  const { locale, dict } = useI18n();
  const [movies, setMovies] = React.useState<TmdbMovieResult[]>(initialMovies);
  const [page, setPage] = React.useState(initialPage);
  const [totalPages, setTotalPages] = React.useState(initialTotalPages);
  const [mediaType, setMediaType] = React.useState<ExploreMediaType>("all");
  const [category, setCategory] = React.useState<ExploreCategory>("trending");
  const [genreId, setGenreId] = React.useState<number | null>(null);
  const [sort, setSort] = React.useState<ExploreSort | null>(null);
  const [searchInput, setSearchInput] = React.useState("");
  const [activeQuery, setActiveQuery] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(initialError);

  const [watchlistKeys, setWatchlistKeys] = React.useState<Set<string>>(() =>
    buildInitialKeySet(initialWatchlistKeys, initialWatchlistTmdbIds),
  );
  const [watchedKeys] = React.useState<Set<string>>(() =>
    buildInitialKeySet(initialWatchedKeys, initialWatchedTmdbIds),
  );
  const [addingKeys, setAddingKeys] = React.useState<Set<string>>(new Set());
  const [detailMovie, setDetailMovie] = React.useState<TmdbMovieResult | null>(
    null,
  );

  const genres = React.useMemo(
    () => getTmdbGenres(locale, mediaType),
    [locale, mediaType],
  );
  const requestIdRef = React.useRef(0);

  const fetchExplore = React.useCallback(
    async ({
      nextMediaType,
      nextCategory,
      nextGenreId,
      nextSort,
      nextQuery,
      nextPage,
      append,
    }: {
      nextMediaType: ExploreMediaType;
      nextCategory: ExploreCategory;
      nextGenreId: number | null;
      nextSort: ExploreSort | null;
      nextQuery: string;
      nextPage: number;
      append: boolean;
    }) => {
      const reqId = requestIdRef.current + 1;
      requestIdRef.current = reqId;

      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams({
          category: nextCategory,
          type: nextMediaType,
          page: String(nextPage),
          lang: locale,
        });
        if (nextGenreId) {
          params.set("genre", String(nextGenreId));
        }
        if (nextSort) {
          params.set("sort", nextSort);
        }
        if (nextQuery.trim()) {
          params.set("q", nextQuery.trim());
        }

        const response = await fetch(`/api/tmdb/explore?${params.toString()}`);
        const payload = (await response.json().catch(() => ({}))) as
          | Partial<TmdbExploreResponse>
          | { error?: string };

        if (requestIdRef.current !== reqId) {
          return;
        }

        if (
          !response.ok ||
          !Array.isArray((payload as TmdbExploreResponse).results)
        ) {
          setError(
            ("error" in payload && payload.error) ||
              dict.explore.unavailableError,
          );
          return;
        }

        const typed = payload as TmdbExploreResponse;
        setMovies((prev) =>
          append ? mergeUniqueMovies(prev, typed.results) : typed.results,
        );
        setPage(typed.page);
        setTotalPages(typed.totalPages);
      } catch {
        if (requestIdRef.current === reqId) {
          setError(dict.explore.unavailableError);
        }
      } finally {
        if (requestIdRef.current === reqId) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [dict.explore.unavailableError, locale],
  );

  const prevLocaleRef = React.useRef(locale);
  const filtersRef = React.useRef({
    mediaType,
    category,
    genreId,
    sort,
    activeQuery,
  });
  React.useEffect(() => {
    filtersRef.current = {
      mediaType,
      category,
      genreId,
      sort,
      activeQuery,
    };
  }, [mediaType, category, genreId, sort, activeQuery]);

  React.useEffect(() => {
    if (prevLocaleRef.current === locale) {
      return;
    }
    prevLocaleRef.current = locale;
    setDetailMovie(null);
    const current = filtersRef.current;
    void fetchExplore({
      nextMediaType: current.mediaType,
      nextCategory: current.category,
      nextGenreId: current.genreId,
      nextSort: current.sort,
      nextQuery: current.activeQuery,
      nextPage: 1,
      append: false,
    });
  }, [fetchExplore, locale]);

  const getMediaTypeLabel = (value: ExploreMediaType): string => {
    switch (value) {
      case "all":
        return dict.explore.mediaAll;
      case "movie":
        return dict.explore.mediaMovies;
      case "tv":
        return dict.explore.mediaSeries;
    }
  };

  const getCategoryLabel = (value: ExploreCategory): string => {
    switch (value) {
      case "trending":
        return dict.explore.trending;
      case "now_playing":
        return dict.explore.nowPlaying;
      case "top_rated":
        return dict.explore.topRated;
      case "upcoming":
        return dict.explore.upcoming;
    }
  };

  const handleMediaTypeChange = (nextMediaType: ExploreMediaType) => {
    setMediaType(nextMediaType);
    setGenreId(null);
    void fetchExplore({
      nextMediaType,
      nextCategory: category,
      nextGenreId: null,
      nextSort: sort,
      nextQuery: activeQuery,
      nextPage: 1,
      append: false,
    });
  };

  const handleCategoryChange = (nextCategory: ExploreCategory) => {
    setCategory(nextCategory);
    setGenreId(null);
    setSort(null);
    setSearchInput("");
    setActiveQuery("");
    void fetchExplore({
      nextMediaType: mediaType,
      nextCategory,
      nextGenreId: null,
      nextSort: null,
      nextQuery: "",
      nextPage: 1,
      append: false,
    });
  };

  const handleGenreChange = (raw: string) => {
    const nextGenreId = raw ? Number(raw) : null;
    setGenreId(nextGenreId);
    setSearchInput("");
    setActiveQuery("");
    void fetchExplore({
      nextMediaType: mediaType,
      nextCategory: category,
      nextGenreId,
      nextSort: sort,
      nextQuery: "",
      nextPage: 1,
      append: false,
    });
  };

  const handleSortChange = (raw: string) => {
    const nextSort = raw ? (raw as ExploreSort) : null;
    setSort(nextSort);
    setSearchInput("");
    setActiveQuery("");
    void fetchExplore({
      nextMediaType: mediaType,
      nextCategory: category,
      nextGenreId: genreId,
      nextSort,
      nextQuery: "",
      nextPage: 1,
      append: false,
    });
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    setActiveQuery(trimmed);
    void fetchExplore({
      nextMediaType: mediaType,
      nextCategory: category,
      nextGenreId: genreId,
      nextSort: sort,
      nextQuery: trimmed,
      nextPage: 1,
      append: false,
    });
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setActiveQuery("");
    void fetchExplore({
      nextMediaType: mediaType,
      nextCategory: category,
      nextGenreId: genreId,
      nextSort: sort,
      nextQuery: "",
      nextPage: 1,
      append: false,
    });
  };

  const handleAddWatchlist = async (movie: TmdbMovieResult) => {
    const key = getMediaKey(movie);
    if (watchlistKeys.has(key) || addingKeys.has(key)) {
      return;
    }

    setAddingKeys((prev) => new Set(prev).add(key));
    try {
      const result = await addToWatchlistAction({ tmdbMovie: movie });
      if (result.alreadyExists) {
        setWatchlistKeys((prev) => new Set(prev).add(key));
        return;
      }
      if (result.error) {
        toast.error(result.error);
        return;
      }

      setWatchlistKeys((prev) => new Set(prev).add(key));
      toast.success(dict.explore.addedToWatchlistToast(movie.title));
    } catch {
      toast.error(dict.explore.unavailableError);
    } finally {
      setAddingKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const isFilteringDiscover = Boolean(genreId || sort) && !activeQuery;

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-2xl border border-border/80 bg-card/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Explore categories"
            className="flex flex-wrap gap-2"
          >
            {CATEGORIES.map((item) => {
              const isSelected =
                !isFilteringDiscover && !activeQuery && category === item;
              return (
                <Button
                  key={item}
                  type="button"
                  size="sm"
                  variant={isSelected ? "default" : "outline"}
                  aria-pressed={isSelected}
                  onClick={() => handleCategoryChange(item)}
                  className="rounded-full"
                >
                  {getCategoryLabel(item)}
                </Button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Media type"
            className="inline-flex rounded-full border border-border/80 bg-background p-0.5"
          >
            {MEDIA_TYPES.map((typeOption) => {
              const isSelected = mediaType === typeOption;
              return (
                <Button
                  key={typeOption}
                  type="button"
                  size="xs"
                  variant={isSelected ? "secondary" : "ghost"}
                  aria-pressed={isSelected}
                  onClick={() => handleMediaTypeChange(typeOption)}
                  className="rounded-full px-3"
                >
                  {getMediaTypeLabel(typeOption)}
                </Button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-1 items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={dict.explore.searchPlaceholder}
                aria-label={dict.explore.searchPlaceholder}
                className="h-9 bg-background pl-9"
              />
            </div>
            <Button type="submit" size="sm" variant="secondary" className="h-9">
              {dict.explore.searchBtn}
            </Button>
            {activeQuery ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleClearSearch}
                className="h-9 px-2.5"
                aria-label={dict.explore.clearSearch}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            ) : null}
          </form>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <select
              aria-label={dict.explore.allGenres}
              value={genreId ? String(genreId) : ""}
              onChange={(event) => handleGenreChange(event.target.value)}
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <option value="">{dict.explore.allGenres}</option>
              {genres.map((genre) => (
                <option key={genre.id} value={String(genre.id)}>
                  {genre.name}
                </option>
              ))}
            </select>

            <select
              aria-label={dict.explore.sortLabel}
              value={sort ?? ""}
              onChange={(event) => handleSortChange(event.target.value)}
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <option value="">{dict.explore.sortPopular}</option>
              <option value="vote_average.desc">
                {dict.explore.sortTopRated}
              </option>
              <option value="primary_release_date.desc">
                {dict.explore.sortNewest}
              </option>
            </select>
          </div>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-xl border border-border/80 bg-card"
            >
              <div className="aspect-[2/3] animate-pulse bg-muted" />
              <div className="space-y-2 p-3">
                <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : movies.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
          <Sparkles className="mb-3 size-8 text-primary/70" aria-hidden="true" />
          <h2 className="font-heading text-xl font-semibold text-foreground">
            {dict.explore.emptyTitle}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {dict.explore.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {movies.map((movie) => {
            const mediaKey = getMediaKey(movie);
            const posterUrl = getTmdbPosterUrl(movie.posterPath, "w342");
            const inWatchlist = watchlistKeys.has(mediaKey);
            const isWatched = watchedKeys.has(mediaKey);
            const isAdding = addingKeys.has(mediaKey);
            const isSeries = movie.mediaType === "tv";

            return (
              <article
                key={mediaKey}
                className="flex flex-col overflow-hidden rounded-xl border border-border/90 bg-card text-card-foreground shadow-xs transition-colors hover:border-primary/40"
              >
                <button
                  type="button"
                  aria-label={dict.explore.detailsFor(movie.title)}
                  onClick={() => setDetailMovie(movie)}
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
                          {dict.explore.seriesBadge}
                        </span>
                      ) : null}
                      {isWatched ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-medium text-foreground shadow-xs backdrop-blur-xs">
                          <Check
                            className="size-3 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{dict.explore.watchedBadge}</span>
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
                    <h2 className="line-clamp-2 font-heading text-sm font-semibold leading-snug text-foreground group-hover:text-primary sm:text-base">
                      {movie.title}
                    </h2>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {movie.year ?? "—"}
                    </p>
                    {movie.genres.length > 0 ? (
                      <div className="mt-auto flex flex-wrap gap-1 pt-1">
                        {localizeTmdbGenres(
                          movie.genres,
                          locale,
                          movie.mediaType === "tv" ? "tv" : "movie",
                        )
                          .slice(0, 2)
                          .map((genre) => (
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
                    onClick={() => void handleAddWatchlist(movie)}
                    className={cn(
                      "flex-1 gap-1",
                      inWatchlist && "text-foreground/80",
                    )}
                  >
                    {isAdding ? (
                      <>
                        <Loader2
                          className="size-3 animate-spin"
                          aria-hidden="true"
                        />
                        <span>{dict.explore.addingWatchlist}</span>
                      </>
                    ) : inWatchlist ? (
                      <>
                        <BookmarkCheck className="size-3" aria-hidden="true" />
                        <span>{dict.explore.inWatchlist}</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="size-3" aria-hidden="true" />
                        <span>{dict.explore.addWatchlist}</span>
                      </>
                    )}
                  </Button>

                  <Button asChild size="xs" className="flex-1 gap-1">
                    <Link href={getLogEntryHref(movie)}>
                      <PlusCircle className="size-3" aria-hidden="true" />
                      <span>{dict.explore.logMovie}</span>
                    </Link>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {page < totalPages && !isLoading && movies.length > 0 ? (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={isLoadingMore}
            onClick={() =>
              void fetchExplore({
                nextMediaType: mediaType,
                nextCategory: category,
                nextGenreId: genreId,
                nextSort: sort,
                nextQuery: activeQuery,
                nextPage: page + 1,
                append: true,
              })
            }
            className="min-w-36"
          >
            {isLoadingMore ? (
              <>
                <Loader2
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
                <span>{dict.explore.loading}</span>
              </>
            ) : (
              <span>{dict.explore.loadMore}</span>
            )}
          </Button>
        </div>
      ) : null}

      <Dialog
        open={Boolean(detailMovie)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setDetailMovie(null);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto bg-background p-6 sm:max-w-lg">
          {detailMovie ? (
            <>
              <DialogHeader>
                <DialogTitle className="font-heading text-xl">
                  {detailMovie.title}
                </DialogTitle>
                <DialogDescription>
                  {[
                    detailMovie.originalTitle &&
                    detailMovie.originalTitle !== detailMovie.title
                      ? detailMovie.originalTitle
                      : null,
                    detailMovie.year ? String(detailMovie.year) : null,
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4 sm:flex-row">
                {getTmdbPosterUrl(detailMovie.posterPath, "w342") ? (
                  <div className="relative mx-auto aspect-[2/3] w-32 shrink-0 overflow-hidden rounded-lg border border-border bg-muted sm:mx-0">
                    <Image
                      src={getTmdbPosterUrl(detailMovie.posterPath, "w342")!}
                      alt={detailMovie.title}
                      fill
                      unoptimized
                      sizes="128px"
                      className="object-cover"
                    />
                  </div>
                ) : null}

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {detailMovie.mediaType === "tv" ? (
                      <Badge variant="default" className="text-xs">
                        {dict.explore.seriesBadge}
                      </Badge>
                    ) : null}
                    {detailMovie.tmdbRating != null ? (
                      <TmdbRatingBadge
                        rating={detailMovie.tmdbRating}
                        size="sm"
                      />
                    ) : null}
                    {watchedKeys.has(getMediaKey(detailMovie)) ? (
                      <Badge variant="secondary" className="gap-1">
                        <Check className="size-3" aria-hidden="true" />
                        <span>{dict.explore.watchedBadge}</span>
                      </Badge>
                    ) : null}
                  </div>

                  {detailMovie.genres.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {localizeTmdbGenres(
                        detailMovie.genres,
                        locale,
                        detailMovie.mediaType === "tv" ? "tv" : "movie",
                      ).map((genre) => (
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
                    {detailMovie.overview ?? dict.explore.noSynopsis}
                  </p>
                </div>
              </div>

              <DialogFooter className="mt-2 gap-2">
                <Button
                  type="button"
                  variant={
                    watchlistKeys.has(getMediaKey(detailMovie))
                      ? "secondary"
                      : "outline"
                  }
                  disabled={
                    watchlistKeys.has(getMediaKey(detailMovie)) ||
                    addingKeys.has(getMediaKey(detailMovie))
                  }
                  onClick={() => void handleAddWatchlist(detailMovie)}
                  className="gap-1.5"
                >
                  {watchlistKeys.has(getMediaKey(detailMovie)) ? (
                    <>
                      <BookmarkCheck className="size-4" aria-hidden="true" />
                      <span>{dict.explore.inWatchlist}</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="size-4" aria-hidden="true" />
                      <span>{dict.explore.addWatchlist}</span>
                    </>
                  )}
                </Button>

                <Button asChild className="gap-1.5">
                  <Link href={getLogEntryHref(detailMovie)}>
                    <PlusCircle className="size-4" aria-hidden="true" />
                    <span>{dict.explore.logMovie}</span>
                  </Link>
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
