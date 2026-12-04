import { redirect } from "next/navigation";
import { z } from "zod";

import { NewEntryForm } from "@/app/entries/new/new-entry-form";
import { NavShell } from "@/components/nav-shell";
import { getTodayDateString } from "@/lib/date";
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

  let preselectedMovie: Movie | null = null;
  if (movieId) {
    const { data } = await supabase
      .from("movies")
      .select("*")
      .eq("id", movieId)
      .maybeSingle();
    preselectedMovie = data ?? null;
  }

  return (
    <NavShell>
      <NewEntryForm
        initialWatchedOn={getTodayDateString()}
        preselectedMovie={preselectedMovie}
        watchlistId={watchlistId}
      />
    </NavShell>
  );
}
