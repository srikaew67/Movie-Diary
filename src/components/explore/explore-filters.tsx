"use client";

import * as React from "react";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COPY } from "@/lib/copy";
import type {
  ExploreCategory,
  ExploreMediaType,
  ExploreSort,
} from "@/lib/tmdb";

const CATEGORIES: ExploreCategory[] = [
  "trending",
  "now_playing",
  "top_rated",
  "upcoming",
];

const MEDIA_TYPES: ExploreMediaType[] = ["all", "movie", "tv"];

const CATEGORY_LABELS: Record<ExploreCategory, string> = {
  trending: COPY.explore.trending,
  now_playing: COPY.explore.nowPlaying,
  top_rated: COPY.explore.topRated,
  upcoming: COPY.explore.upcoming,
};

const MEDIA_TYPE_LABELS: Record<ExploreMediaType, string> = {
  all: COPY.explore.mediaAll,
  movie: COPY.explore.mediaMovies,
  tv: COPY.explore.mediaSeries,
};

export interface ExploreFiltersProps {
  category: ExploreCategory;
  mediaType: ExploreMediaType;
  genreId: number | null;
  sort: ExploreSort | null;
  searchInput: string;
  activeQuery: string;
  genres: Array<{ id: number; name: string }>;
  onCategoryChange: (category: ExploreCategory) => void;
  onMediaTypeChange: (mediaType: ExploreMediaType) => void;
  onSearchInputChange: (value: string, composing?: boolean) => void;
  onSearchSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onClearSearch: () => void;
  onGenreChange: (rawGenreId: string) => void;
  onSortChange: (rawSort: string) => void;
}

/**
 * Filter, category, media-type, search, genre, and sort toolbar for the
 * Explore catalog view.
 */
export function ExploreFilters({
  category,
  mediaType,
  genreId,
  sort,
  searchInput,
  activeQuery,
  genres,
  onCategoryChange,
  onMediaTypeChange,
  onSearchInputChange,
  onSearchSubmit,
  onClearSearch,
  onGenreChange,
  onSortChange,
}: ExploreFiltersProps) {
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const isSearchingByTitle = Boolean(searchInput.trim() || activeQuery);
  const isFilteringDiscover = Boolean(genreId || sort) && !activeQuery;

  return (
    <div className="space-y-4 rounded-2xl border border-border/80 bg-card/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Explore categories"
          className="flex flex-wrap gap-2"
        >
          {CATEGORIES.map((item) => {
            const isSelected =
              !isFilteringDiscover && !isSearchingByTitle && category === item;
            return (
              <Button
                key={item}
                type="button"
                size="sm"
                variant={isSelected ? "default" : "outline"}
                aria-pressed={isSelected}
                disabled={isSearchingByTitle}
                onClick={() => onCategoryChange(item)}
                className="rounded-full"
              >
                {CATEGORY_LABELS[item]}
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
                onClick={() => onMediaTypeChange(typeOption)}
                className="rounded-full px-3"
              >
                {MEDIA_TYPE_LABELS[typeOption]}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <form
          onSubmit={onSearchSubmit}
          className="flex flex-1 items-center gap-2"
        >
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              ref={searchInputRef}
              type="search"
              value={searchInput}
              onChange={(event) =>
                onSearchInputChange(
                  event.target.value,
                  (event.nativeEvent as InputEvent).isComposing,
                )
              }
              onCompositionEnd={(event) =>
                onSearchInputChange(event.currentTarget.value)
              }
              placeholder={COPY.explore.searchPlaceholder}
              aria-label={COPY.explore.searchPlaceholder}
              className="h-9 appearance-none bg-background pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchInput || activeQuery ? (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => {
                  onClearSearch();
                  searchInputRef.current?.focus();
                }}
                className="absolute inset-y-0 right-0.5 my-auto size-8 text-muted-foreground"
                aria-label={COPY.explore.clearSearch}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
          <Button type="submit" size="sm" variant="secondary" className="h-9">
            {COPY.explore.searchBtn}
          </Button>
        </form>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <select
            aria-label={COPY.explore.allGenres}
            value={genreId ? String(genreId) : ""}
            onChange={(event) => onGenreChange(event.target.value)}
            className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <option value="">{COPY.explore.allGenres}</option>
            {genres.map((genre) => (
              <option key={genre.id} value={String(genre.id)}>
                {genre.name}
              </option>
            ))}
          </select>

          <select
            aria-label={COPY.explore.sortLabel}
            value={sort ?? ""}
            onChange={(event) => onSortChange(event.target.value)}
            className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <option value="">
              {isSearchingByTitle
                ? COPY.explore.sortRelevant
                : COPY.explore.sortPopular}
            </option>
            <option value="vote_average.desc">
              {COPY.explore.sortTopRated}
            </option>
            <option value="primary_release_date.desc">
              {COPY.explore.sortNewest}
            </option>
          </select>
        </div>
      </div>
    </div>
  );
}
