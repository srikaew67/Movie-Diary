import { redirect } from "next/navigation";
import { z } from "zod";

import { NewEntryForm } from "@/app/entries/new/new-entry-form";
import { NavShell } from "@/components/nav-shell";
import { getTodayDateString } from "@/lib/date";
import { getServerLocale } from "@/lib/i18n-server";
import { getSignedMediaUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { getTmdbMovieDetails, type TmdbMediaType, type TmdbMovieResult } from "@/lib/tmdb";
import type { Movie } from "@/types/database";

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

export default async function NewEntryPage({
  searchParams,
}: NewEntryPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const resolvedParams = await searchParams;
  const movieId = uuidSchema.safeParse(resolvedParams.movieId).success
    ? resolvedParams.movieId
    : undefined;
  const watchlistId = uuidSchema.safeParse(resolvedParams.watchlistId).success
    ? resolvedParams.watchlistId
    : null;
  const tmdbId = tmdbIdSchema.safeParse(resolvedParams.tmdbId).success
    ? Number(resolvedParams.tmdbId)
    : null;
  const requestedMediaType: TmdbMediaType =
    resolvedParams.type === "tv" ? "tv" : "movie";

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
        { useServerCache: true },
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

  return (
    <NavShell>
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
