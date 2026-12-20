"use client";

import * as React from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { addToWatchlistAction } from "@/app/(app)/watchlist/actions";
import { ExploreDetailDialog } from "@/components/explore/explore-detail-dialog";
import { ExploreFilters } from "@/components/explore/explore-filters";
import { ExploreMovieCard } from "@/components/explore/explore-movie-card";
import { Button } from "@/components/ui/button";
import { COPY } from "@/lib/copy";
import {
  getTmdbGenres,
  type ExploreCategory,
  type ExploreMediaType,
  type ExploreSort,
  type TmdbMovieResult,
} from "@/lib/tmdb";
import type { ExploreMovieResult, ExploreResponse } from "@/lib/tmdb/types";
import { SEARCH_DEBOUNCE_MS, useSearchRequest } from "@/lib/use-search-request";

export interface ExploreMoviesViewProps {
  initialMovies: ExploreMovieResult[];
  initialPage: number;
  initialTotalPages: number;
  initialWatchlistTmdbIds?: number[];
  initialWatchedTmdbIds?: number[];
  initialWatchlistKeys?: string[];
  initialWatchedKeys?: string[];
  initialError?: string | null;
}

function getMediaKey(
  movie: Pick<TmdbMovieResult, "tmdbId" | "mediaType">,
): string {
  return `${movie.mediaType === "tv" ? "tv" : "movie"}:${movie.tmdbId}`;
}

function isExplorePageNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 500
  );
}

function buildInitialKeySet(
  keys?: string[],
  legacyIds?: number[],
): Set<string> {
  const result = new Set<string>(keys ?? []);
  for (const id of legacyIds ?? []) {
    result.add(`movie:${id}`);
  }
  return result;
}

function mergeUniqueMovies(
  existing: ExploreMovieResult[],
  incoming: ExploreMovieResult[],
): ExploreMovieResult[] {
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

function getLogEntryHref(
  movie: Pick<TmdbMovieResult, "tmdbId" | "mediaType">,
): string {
  return movie.mediaType === "tv"
    ? `/entries/new?tmdbId=${movie.tmdbId}&type=tv`
    : `/entries/new?tmdbId=${movie.tmdbId}`;
}

/**
 * Coordinates TMDB Explore search, category/media-type/genre/sort filtering,
 * pagination, watchlist mutations, and detail dialog state.
 */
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
  const [movies, setMovies] = React.useState(initialMovies);
  const [page, setPage] = React.useState(initialPage);
  const [totalPages, setTotalPages] = React.useState(initialTotalPages);
  const [mediaType, setMediaType] = React.useState<ExploreMediaType>("all");
  const [category, setCategory] = React.useState<ExploreCategory>("trending");
  const [genreId, setGenreId] = React.useState<number | null>(null);
  const [sort, setSort] = React.useState<ExploreSort | null>(null);
  const [searchInput, setSearchInput] = React.useState("");
  const [committedRequest, setCommittedRequest] = React.useState<{
    mediaType: ExploreMediaType;
    category: ExploreCategory;
    genreId: number | null;
    sort: ExploreSort | null;
    query: string;
  }>({
    mediaType: "all",
    category: "trending",
    genreId: null,
    sort: null,
    query: "",
  });
  const [isLoading, setIsLoading] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [retryAppend, setRetryAppend] = React.useState(false);
  const [error, setError] = React.useState<string | null>(initialError);

  const [watchlistKeys, setWatchlistKeys] = React.useState<Set<string>>(() =>
    buildInitialKeySet(initialWatchlistKeys, initialWatchlistTmdbIds),
  );
  const [watchedKeys] = React.useState<Set<string>>(() =>
    buildInitialKeySet(initialWatchedKeys, initialWatchedTmdbIds),
  );
  const [addingKeys, setAddingKeys] = React.useState<Set<string>>(new Set());
  const [detailMovie, setDetailMovie] =
    React.useState<ExploreMovieResult | null>(null);

  const activeQuery = committedRequest.query;
  const sameMediaAndCategory =
    mediaType === committedRequest.mediaType &&
    category === committedRequest.category;
  const sameBrowseFilters =
    genreId === committedRequest.genreId && sort === committedRequest.sort;
  const matchesCommittedRequest =
    searchInput.trim() === activeQuery &&
    sameMediaAndCategory &&
    (Boolean(activeQuery) || sameBrowseFilters);

  const genres = React.useMemo(
    () => getTmdbGenres("en", mediaType),
    [mediaType],
  );
  const selectedGenreName = genres.find((genre) => genre.id === genreId)?.name;
  const visibleMovies = React.useMemo(() => {
    if (!activeQuery) return movies;

    const matches = selectedGenreName
      ? movies.filter((movie) => movie.genres.includes(selectedGenreName))
      : movies;

    if (sort === "vote_average.desc") {
      return [...matches].sort(
        (a, b) => (b.tmdbRating ?? -1) - (a.tmdbRating ?? -1),
      );
    }
    if (sort === "primary_release_date.desc") {
      return [...matches].sort((a, b) =>
        (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""),
      );
    }
    return matches;
  }, [activeQuery, movies, selectedGenreName, sort]);
  const { run, cancel } = useSearchRequest();

  function fetchExplore(
    {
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
    },
    delay = 0,
  ) {
    run(async (signal) => {
      setRetryAppend(append);
      setIsLoadingMore(append);
      setIsLoading(!append);
      setError(null);

      try {
        const params = new URLSearchParams({
          category: nextCategory,
          type: nextMediaType,
          page: String(nextPage),
          lang: "en",
        });
        const query = nextQuery.trim();
        if (query) {
          params.set("q", query);
        } else {
          if (nextGenreId) params.set("genre", String(nextGenreId));
          if (nextSort) params.set("sort", nextSort);
        }

        const response = await fetch(`/api/tmdb/explore?${params.toString()}`, {
          signal,
        });
        const payload = (await response.json().catch(() => null)) as
          (Partial<ExploreResponse> & { error?: unknown }) | null;

        if (signal.aborted) {
          return;
        }

        if (
          !response.ok ||
          !Array.isArray(payload?.results) ||
          !isExplorePageNumber(payload.page) ||
          !isExplorePageNumber(payload.totalPages)
        ) {
          setError(
            (typeof payload?.error === "string" && payload.error) ||
              COPY.explore.unavailableError,
          );
          return;
        }

        const { results, page, totalPages } = payload;
        setMovies((prev) =>
          append ? mergeUniqueMovies(prev, results) : results,
        );
        setPage(page);
        setTotalPages(totalPages);
        if (!append) {
          setCommittedRequest({
            mediaType: nextMediaType,
            category: nextCategory,
            genreId: nextGenreId,
            sort: nextSort,
            query,
          });
        }
      } catch {
        if (!signal.aborted) {
          setError(COPY.explore.unavailableError);
        }
      } finally {
        if (!signal.aborted) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    }, delay);
  }

  const handleMediaTypeChange = (nextMediaType: ExploreMediaType) => {
    setMediaType(nextMediaType);
    setGenreId(null);
    fetchExplore({
      nextMediaType,
      nextCategory: category,
      nextGenreId: null,
      nextSort: sort,
      nextQuery: searchInput.trim(),
      nextPage: 1,
      append: false,
    });
  };

  const handleCategoryChange = (nextCategory: ExploreCategory) => {
    setCategory(nextCategory);
    setGenreId(null);
    setSort(null);
    fetchExplore({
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
    if (searchInput.trim()) return;
    fetchExplore({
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
    if (searchInput.trim()) return;
    fetchExplore({
      nextMediaType: mediaType,
      nextCategory: category,
      nextGenreId: genreId,
      nextSort,
      nextQuery: "",
      nextPage: 1,
      append: false,
    });
  };

  function loadMore() {
    fetchExplore({
      nextMediaType: mediaType,
      nextCategory: category,
      nextGenreId: genreId,
      nextSort: sort,
      nextQuery: activeQuery,
      nextPage: page + 1,
      append: true,
    });
  }

  const searchFor = (query: string, delay = 0) => {
    fetchExplore(
      {
        nextMediaType: mediaType,
        nextCategory: category,
        nextGenreId: genreId,
        nextSort: sort,
        nextQuery: query,
        nextPage: 1,
        append: false,
      },
      delay,
    );
  };

  const handleSearchInputChange = (value: string, composing = false) => {
    setSearchInput(value);
    const query = value.trim();
    if (
      composing ||
      (!query &&
        !activeQuery &&
        !error &&
        sameMediaAndCategory &&
        sameBrowseFilters &&
        !isLoading &&
        !isLoadingMore)
    ) {
      cancel();
      return;
    }
    searchFor(query, query ? SEARCH_DEBOUNCE_MS : 0);
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    searchFor(searchInput.trim());
  };

  const handleAddWatchlist = async (movie: ExploreMovieResult) => {
    const key = getMediaKey(movie);
    if (movie.isInWatchlist || watchlistKeys.has(key) || addingKeys.has(key)) {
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
      toast.success(COPY.explore.addedToWatchlistToast(movie.title));
    } catch {
      toast.error(COPY.explore.unavailableError);
    } finally {
      setAddingKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const detailKey = detailMovie ? getMediaKey(detailMovie) : null;

  return (
    <div className="space-y-6">
      <ExploreFilters
        category={category}
        mediaType={mediaType}
        genreId={genreId}
        sort={sort}
        searchInput={searchInput}
        activeQuery={activeQuery}
        genres={genres}
        onCategoryChange={handleCategoryChange}
        onMediaTypeChange={handleMediaTypeChange}
        onSearchInputChange={handleSearchInputChange}
        onSearchSubmit={handleSearchSubmit}
        onClearSearch={() => handleSearchInputChange("")}
        onGenreChange={handleGenreChange}
        onSortChange={handleSortChange}
      />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
          <Button type="button" variant="outline" className="ml-2 min-h-11"
            onClick={() => retryAppend && matchesCommittedRequest
              ? loadMore()
              : searchFor(searchInput.trim())}>
            {COPY.explore.retry}
          </Button>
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
      ) : error && visibleMovies.length === 0 ? null : visibleMovies.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
          <Sparkles
            className="mb-3 size-8 text-primary/70"
            aria-hidden="true"
          />
          <h2 className="font-heading text-xl font-semibold text-foreground">
            {COPY.explore.emptyTitle}
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {activeQuery && page < totalPages
              ? COPY.explore.emptySearchPageDesc
              : COPY.explore.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {visibleMovies.map((movie) => {
            const mediaKey = getMediaKey(movie);
            return (
              <ExploreMovieCard
                key={mediaKey}
                movie={movie}
                logHref={getLogEntryHref(movie)}
                inWatchlist={
                  Boolean(movie.isInWatchlist) || watchlistKeys.has(mediaKey)
                }
                isWatched={movie.isWatched ?? watchedKeys.has(mediaKey)}
                isAdding={addingKeys.has(mediaKey)}
                onSelect={setDetailMovie}
                onAddWatchlist={(selected) => void handleAddWatchlist(selected)}
              />
            );
          })}
        </div>
      )}

      {!error && page < totalPages &&
      !isLoading &&
      matchesCommittedRequest &&
      (activeQuery || movies.length > 0) ? (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={isLoadingMore}
            onClick={loadMore}
            className="min-w-36"
          >
            {isLoadingMore ? (
              <>
                <Loader2
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
                <span>{COPY.explore.loading}</span>
              </>
            ) : (
              <span>{COPY.explore.loadMore}</span>
            )}
          </Button>
        </div>
      ) : null}

      <ExploreDetailDialog
        movie={detailMovie}
        open={Boolean(detailMovie)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setDetailMovie(null);
          }
        }}
        logHref={detailMovie ? getLogEntryHref(detailMovie) : "#"}
        inWatchlist={Boolean(
          detailMovie?.isInWatchlist ||
          (detailKey && watchlistKeys.has(detailKey)),
        )}
        isWatched={
          detailMovie?.isWatched ??
          (detailKey !== null && watchedKeys.has(detailKey))
        }
        isAdding={detailKey ? addingKeys.has(detailKey) : false}
        onAddWatchlist={(selected) => void handleAddWatchlist(selected)}
      />
    </div>
  );
}
