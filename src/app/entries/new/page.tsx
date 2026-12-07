import { redirect } from "next/navigation";
import { z } from "zod";

import { NewEntryForm } from "@/app/entries/new/new-entry-form";
import { NavShell } from "@/components/nav-shell";
import { getTodayDateString } from "@/lib/date";
import { getServerLocale } from "@/lib/i18n-server";
import { getNavShellUser } from "@/lib/nav-user";
import { getSignedMediaUrls, isTestRuntime } from "@/lib/storage";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import {
  getTmdbMovieDetails,
  needsLocalizedMovieFetch,
  type TmdbMediaType,
  type TmdbMovieResult,
} from "@/lib/tmdb";
import type { Database, Movie } from "@/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();
const tmdbIdSchema = z.coerce.number().int().positive();

interface NewEntryPageProps {
  searchParams: Promise<{
    movieId?: string;
    watchlistId?: string;
    tmdbId?: string;
    type?: string;
  }>;
}

async function resolvePreselectedMovie({
  supabase,
  movieId,
  watchlistId,
  tmdbId,
  requestedMediaType,
}: {
  supabase: SupabaseClient<Database>;
  movieId?: string;
  watchlistId: string | null;
  tmdbId: number | null;
  requestedMediaType: TmdbMediaType;
}): Promise<{
  preselectedMovie: Movie | null;
  preselectedPosterSignedUrl: string | null;
  initialTmdbMovie: TmdbMovieResult | null;
}> {
  let resolvedMovieId = movieId;
  if (!resolvedMovieId && watchlistId) {
    const { data: watchlistRow } = await supabase
      .from("watchlist")
      .select("movie_id")
      .eq("id", watchlistId)
      .is("watched_entry_id", null)
      .maybeSingle();
    if (watchlistRow?.movie_id) {
      resolvedMovieId = watchlistRow.movie_id;
    }
  }

  let preselectedMovie: Movie | null = null;
  let preselectedPosterSignedUrl: string | null = null;
  let initialTmdbMovie: TmdbMovieResult | null = null;

  if (resolvedMovieId) {
    const { data } = await supabase
      .from("movies")
      .select("*")
      .eq("id", resolvedMovieId)
      .maybeSingle();
    preselectedMovie = data ?? null;

    if (
      preselectedMovie &&
      !preselectedMovie.poster_path &&
      preselectedMovie.poster_storage_path
    ) {
      const signed = await getSignedMediaUrls(
        [preselectedMovie.poster_storage_path],
        supabase,
        { useServerCache: !isTestRuntime() },
      );
      preselectedPosterSignedUrl =
        signed[preselectedMovie.poster_storage_path] ?? null;
    }
  } else if (tmdbId) {
    const { data: existingMovie } = await supabase
      .from("movies")
      .select("*")
      .eq("tmdb_id", tmdbId)
      .eq("media_type", requestedMediaType)
      .maybeSingle();

    if (existingMovie) {
      preselectedMovie = existingMovie;
    } else if (process.env.TMDB_API_KEY?.trim()) {
      try {
        const locale = await getServerLocale();
        initialTmdbMovie = await getTmdbMovieDetails(
          tmdbId,
          locale,
          requestedMediaType,
        );
      } catch {
        // Fall back gracefully to regular search mode if TMDB lookup fails.
      }
    }
  }

  if (preselectedMovie && preselectedMovie.tmdb_id && process.env.TMDB_API_KEY?.trim()) {
    const locale = await getServerLocale();
    if (needsLocalizedMovieFetch(preselectedMovie, locale)) {
      try {
        const localized = await getTmdbMovieDetails(
          preselectedMovie.tmdb_id,
          locale,
          preselectedMovie.media_type === "tv" ? "tv" : "movie",
        );
        preselectedMovie = {
          ...preselectedMovie,
          title: localized.title || preselectedMovie.title,
          overview: localized.overview ?? preselectedMovie.overview,
          genres:
            localized.genres.length > 0
              ? localized.genres
              : preselectedMovie.genres,
          runtime_min: localized.runtimeMin ?? preselectedMovie.runtime_min,
        };
      } catch {
        // Keep cached DB movie if TMDB lookup fails.
      }
    }
  }

  return {
    preselectedMovie,
    preselectedPosterSignedUrl,
    initialTmdbMovie,
  };
}

export default async function NewEntryPage({
  searchParams,
}: NewEntryPageProps) {
  const [supabase, user] = await Promise.all([
    getRequestSupabaseClient(),
    getCurrentUser(),
  ]);

  if (!user) {
    redirect("/login");
  }

  const resolvedParams = await searchParams;
  const parsedMovieId = uuidSchema.safeParse(resolvedParams.movieId);
  const movieId = parsedMovieId.success ? parsedMovieId.data : undefined;
  const parsedWatchlistId = uuidSchema.safeParse(resolvedParams.watchlistId);
  const watchlistId = parsedWatchlistId.success
    ? parsedWatchlistId.data
    : null;
  const parsedTmdbId = tmdbIdSchema.safeParse(resolvedParams.tmdbId);
  const tmdbId = parsedTmdbId.success ? parsedTmdbId.data : null;
  const requestedMediaType: TmdbMediaType =
    resolvedParams.type === "tv" ? "tv" : "movie";

  const [
    navUser,
    { preselectedMovie, preselectedPosterSignedUrl, initialTmdbMovie },
  ] = await Promise.all([
    getNavShellUser(),
    resolvePreselectedMovie({
      supabase,
      movieId,
      watchlistId,
      tmdbId,
      requestedMediaType,
    }),
  ]);

  return (
    <NavShell initialUser={navUser}>
      <NewEntryForm
        initialWatchedOn={getTodayDateString()}
        preselectedMovie={preselectedMovie}
        preselectedPosterSignedUrl={preselectedPosterSignedUrl}
        initialTmdbMovie={initialTmdbMovie}
        watchlistId={watchlistId}
      />
    </NavShell>
  );
}
