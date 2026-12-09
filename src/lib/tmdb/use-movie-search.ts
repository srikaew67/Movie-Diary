import { useState, type FormEvent } from "react";

import { SEARCH_DEBOUNCE_MS, useSearchRequest } from "@/lib/use-search-request";
import type { TmdbMovieResult } from "./types";

export function useTmdbMovieSearch({
  onManualFallback,
  onSearchStart,
}: {
  onManualFallback: (title: string, reason: "unavailable" | "network") => void;
  onSearchStart?: () => void;
}) {
  const { run, cancel } = useSearchRequest();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TmdbMovieResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  function cancelSearch() {
    cancel();
    setIsSearching(false);
  }

  function resetSearch() {
    cancelSearch();
    setSearchQuery("");
    setSearchResults([]);
    setSearchError(null);
    setHasSearched(false);
  }

  function search(query: string, submitted: boolean) {
    run(
      async (signal) => {
        setIsSearching(true);
        setSearchError(null);
        onSearchStart?.();

        function handleUnavailable(reason: "unavailable" | "network") {
          if (submitted) onManualFallback(query, reason);
          else
            setSearchError(
              "Search is unavailable. You can enter the title manually.",
            );
        }

        try {
          const response = await fetch(
            `/api/tmdb/search?q=${encodeURIComponent(query)}&lang=en&type=all`,
            { signal },
          );
          const data = (await response.json().catch(() => ({}))) as {
            results?: TmdbMovieResult[];
            error?: string;
            fallbackToManual?: boolean;
          };
          if (signal.aborted) return;

          if (response.status === 503 || data.fallbackToManual) {
            handleUnavailable("unavailable");
          } else if (!response.ok) {
            setSearchError(data.error ?? "Could not search TMDB right now.");
          } else {
            setSearchResults(Array.isArray(data.results) ? data.results : []);
            setHasSearched(true);
          }
        } catch {
          if (!signal.aborted) handleUnavailable("network");
        } finally {
          if (!signal.aborted) setIsSearching(false);
        }
      },
      submitted ? 0 : SEARCH_DEBOUNCE_MS,
    );
  }

  function updateSearch(value: string, composing = false) {
    cancelSearch();
    setSearchQuery(value);
    setSearchResults([]);
    setHasSearched(false);
    setSearchError(null);
    const query = value.trim();
    if (!composing && query) search(query, false);
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = searchQuery.trim();
    if (query) search(query, true);
  }

  return {
    searchQuery,
    searchResults,
    searchError,
    isSearching,
    hasSearched,
    updateSearch,
    handleSearchSubmit,
    cancelSearch,
    resetSearch,
  };
}
