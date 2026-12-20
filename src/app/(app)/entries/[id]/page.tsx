import { notFound, redirect } from "next/navigation";

import { EntryHero } from "@/app/(app)/entries/[id]/_components/entry-hero";
import { EntryPhotosGallery } from "@/app/(app)/entries/[id]/_components/entry-photos-gallery";
import { EntryRatingsSection } from "@/app/(app)/entries/[id]/_components/entry-ratings-section";
import { COPY } from "@/lib/copy";
import {
  getDiaryProfiles,
  getEntryById,
  getTmdbPosterUrl,
} from "@/lib/entries";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import { buildImdbUrl, getTmdbMovieDetails } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

interface EntryDetailPageProps {
  searchParams: Promise<{ timeline?: string | string[] }>;
  params: Promise<{ id: string }>;
}

export default async function EntryDetailPage({
  params,
  searchParams,
}: EntryDetailPageProps) {
  const [supabase, user] = await Promise.all([
    getRequestSupabaseClient(),
    getCurrentUser(),
  ]);

  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const { timeline } = await searchParams;
  const [entry, profiles] = await Promise.all([
    getEntryById(id),
    getDiaryProfiles(),
  ]);

  if (!entry) {
    notFound();
  }

  const mediaType = entry.movie.media_type === "tv" ? "tv" : "movie";

  let localizedMovie = null;
  if (
    entry.movie.tmdb_id &&
    process.env.TMDB_API_KEY?.trim() &&
    (!entry.movie.overview ||
      !entry.movie.imdb_id ||
      entry.movie.tmdb_rating == null)
  ) {
    try {
      localizedMovie = await getTmdbMovieDetails(
        entry.movie.tmdb_id,
        "en",
        mediaType,
      );
    } catch {
      localizedMovie = null;
    }
  }

  const imdbId = entry.movie.imdb_id ?? localizedMovie?.imdbId ?? null;
  const tmdbRating =
    entry.movie.tmdb_rating ?? localizedMovie?.tmdbRating ?? null;

  // Persist newly enriched TMDB/IMDb metadata back to Postgres so future views avoid external API calls.
  if (
    (imdbId && !entry.movie.imdb_id) ||
    (tmdbRating !== null && entry.movie.tmdb_rating == null)
  ) {
    try {
      await supabase
        .from("movies")
        .update({
          ...(imdbId && !entry.movie.imdb_id ? { imdb_id: imdbId } : {}),
          ...(tmdbRating !== null && entry.movie.tmdb_rating == null
            ? { tmdb_rating: tmdbRating }
            : {}),
        })
        .eq("id", entry.movie.id);
    } catch {
      // Non-critical cache backfill; keep rendering smoothly even if write fails.
    }
  }

  const imdbUrl = buildImdbUrl(imdbId);

  const movieTitle = localizedMovie?.title || entry.movie.title;
  const movieOverview = localizedMovie?.overview || entry.movie.overview;
  const movieGenres =
    localizedMovie && localizedMovie.genres.length > 0
      ? localizedMovie.genres
      : (entry.movie.genres ?? []);
  const movieRuntimeMin =
    entry.movie.runtime_min ?? localizedMovie?.runtimeMin ?? null;

  const myProfile =
    entry.myRating?.profile ??
    profiles.find((profile) => profile.id === user.id) ??
    null;
  const partnerProfile =
    entry.partnerRating?.profile ??
    profiles.find((profile) => profile.id !== user.id) ??
    null;

  const myName =
    myProfile?.display_name?.trim() || COPY.entryDetail.youFallback;
  const partnerName =
    partnerProfile?.display_name?.trim() || COPY.entryDetail.coViewerFallback;
  const tmdbPosterUrl = getTmdbPosterUrl(entry.movie.poster_path, "w500");
  const posterUrl = tmdbPosterUrl ?? entry.posterSignedUrl ?? null;
  const entryPhotos = entry.photos ?? [];
  const isPartnerHidden = Boolean(entry.partnerRating?.isHidden);
  const hasBothVisibleRatings =
    entry.myRating !== null && entry.partnerRating !== null && !isPartnerHidden;

  return (
    <div className="space-y-8">
      <EntryHero
        timeline={typeof timeline === "string" ? timeline : undefined}
        entryId={entry.id}
        movieId={entry.movie_id}
        movieTitle={movieTitle}
        originalTitle={entry.movie.original_title}
        mediaType={mediaType}
        blindRating={entry.blind_rating}
        genres={movieGenres}
        year={entry.movie.year}
        runtimeMin={movieRuntimeMin}
        tmdbRating={tmdbRating}
        imdbUrl={imdbUrl}
        overview={movieOverview}
        posterUrl={posterUrl}
        watchedOn={entry.watched_on}
        watchedWhere={entry.watched_where}
        occasion={entry.occasion}
      />

      <EntryRatingsSection
        entryId={entry.id}
        blindRating={entry.blind_rating}
        sharedNote={entry.shared_note}
        averageScore={entry.averageScore}
        scoreDifference={entry.scoreDifference}
        myName={myName}
        partnerName={partnerName}
        myProfile={myProfile}
        partnerProfile={partnerProfile}
        myRating={entry.myRating}
        partnerRating={entry.partnerRating}
        isPartnerHidden={isPartnerHidden}
        hasBothVisibleRatings={hasBothVisibleRatings}
      />

      <EntryPhotosGallery
        entryId={entry.id}
        movieTitle={movieTitle}
        photos={entryPhotos}
      />
    </div>
  );
}
