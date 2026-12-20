import type { ExploreDetails, TmdbMovieResult } from "@/lib/tmdb";

export type TitleInfo = Omit<ExploreDetails, "runtimeMin"> & {
  runtime: string | null;
};

// Share pending and successful requests only while this Explore result is retained.
const requests = new WeakMap<TmdbMovieResult, Promise<TitleInfo | null>>();

export function loadTitleInfo(movie: TmdbMovieResult) {
  const cached = requests.get(movie);
  if (cached) return cached;
  const url = `/api/tmdb/details?type=${movie.mediaType ?? "movie"}&id=${movie.tmdbId}`;
  const request = fetch(url, { signal: AbortSignal.timeout(12000) })
    .then(async (response): Promise<TitleInfo> => {
      if (!response.ok) throw new Error();
      return response.json();
    })
    .catch(() => {
      requests.delete(movie);
      return null;
    });
  requests.set(movie, request);
  return request;
}
