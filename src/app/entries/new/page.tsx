import { redirect } from "next/navigation";
import { z } from "zod";

import { NewEntryForm } from "@/app/entries/new/new-entry-form";
import { NavShell } from "@/components/nav-shell";
import { getTodayDateString } from "@/lib/date";
import { getSignedMediaUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import type { Movie } from "@/types/database";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

interface NewEntryPageProps {
  searchParams: Promise<{
    movieId?: string;
    watchlistId?: string;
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
      );
      preselectedPosterSignedUrl =
        signed[preselectedMovie.poster_storage_path] ?? null;
    }
  }

  return (
    <NavShell>
      <NewEntryForm
        initialWatchedOn={getTodayDateString()}
        preselectedMovie={preselectedMovie}
        preselectedPosterSignedUrl={preselectedPosterSignedUrl}
        watchlistId={watchlistId}
      />
    </NavShell>
  );
}
