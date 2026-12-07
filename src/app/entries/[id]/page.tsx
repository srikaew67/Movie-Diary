import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Camera,
  Clock,
  EyeOff,
  Film,
  ImageOff,
  Lock,
  MapPin,
  MessageSquareQuote,
  Pencil,
  RefreshCw,
  Sparkles,
} from "lucide-react";

import { DeleteEntryDialog } from "@/app/entries/[id]/delete-entry-dialog";
import { MyRatingForm } from "@/app/entries/[id]/my-rating-form";
import { ImdbLinkBadge, TmdbRatingBadge } from "@/components/imdb-badge";
import { NavShell } from "@/components/nav-shell";
import { ProfileAvatar } from "@/components/profile-avatar";
import { StarRatingDisplay } from "@/components/star-rating-display";
import { RATING_MAX } from "@/lib/config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatWatchedDate } from "@/lib/date";
import {
  getDiaryProfiles,
  getEntryById,
  getTmdbPosterUrl,
} from "@/lib/entries";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { getNavShellUser } from "@/lib/nav-user";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import {
  buildImdbUrl,
  containsThaiText,
  getTmdbMovieDetails,
  localizeTmdbGenres,
  needsLocalizedMovieFetch,
} from "@/lib/tmdb";

export const dynamic = "force-dynamic";

interface EntryDetailPageProps {
  params: Promise<{ id: string }>;
}

function formatAverage(score: number): string {
  return Number.isInteger(score)
    ? score.toFixed(1)
    : score.toFixed(2).replace(/0$/, "");
}

export default async function EntryDetailPage({
  params,
}: EntryDetailPageProps) {
  const [supabase, user] = await Promise.all([
    getRequestSupabaseClient(),
    getCurrentUser(),
  ]);

  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const [locale, entry, profiles, navUser] = await Promise.all([
    getServerLocale(),
    getEntryById(id),
    getDiaryProfiles(),
    getNavShellUser(),
  ]);

  if (!entry) {
    notFound();
  }

  const dict = getDictionary(locale);

  const mediaType = entry.movie.media_type === "tv" ? "tv" : "movie";
  const hasThaiCachedFields =
    containsThaiText(entry.movie.title) ||
    containsThaiText(entry.movie.overview) ||
    (entry.movie.genres ?? []).some((genre) => containsThaiText(genre));

  let localizedMovie = null;
  if (
    entry.movie.tmdb_id &&
    process.env.TMDB_API_KEY?.trim() &&
    needsLocalizedMovieFetch(entry.movie, locale)
  ) {
    try {
      localizedMovie = await getTmdbMovieDetails(
        entry.movie.tmdb_id,
        locale,
        mediaType,
      );
    } catch {
      localizedMovie = null;
    }
  }

  const imdbId = entry.movie.imdb_id ?? localizedMovie?.imdbId ?? null;
  const tmdbRating =
    entry.movie.tmdb_rating ?? localizedMovie?.tmdbRating ?? null;
  const shouldBackfillEnglishFields =
    locale === "en" && localizedMovie !== null && hasThaiCachedFields;

  // Persist newly enriched TMDB/IMDb metadata (and canonical English fields when Thai text was cached)
  // back to Postgres so future English views avoid extra external API calls.
  if (
    (imdbId && !entry.movie.imdb_id) ||
    (tmdbRating !== null && entry.movie.tmdb_rating == null) ||
    shouldBackfillEnglishFields
  ) {
    try {
      await supabase
        .from("movies")
        .update({
          ...(imdbId && !entry.movie.imdb_id ? { imdb_id: imdbId } : {}),
          ...(tmdbRating !== null && entry.movie.tmdb_rating == null
            ? { tmdb_rating: tmdbRating }
            : {}),
          ...(shouldBackfillEnglishFields && localizedMovie
            ? {
                title: localizedMovie.title,
                overview: localizedMovie.overview,
                genres:
                  localizedMovie.genres.length > 0
                    ? localizedMovie.genres
                    : entry.movie.genres,
              }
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
  const rawGenres =
    localizedMovie && localizedMovie.genres.length > 0
      ? localizedMovie.genres
      : (entry.movie.genres ?? []);
  const movieGenres = localizeTmdbGenres(rawGenres, locale, mediaType);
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

  const myName = myProfile?.display_name?.trim() || dict.entryDetail.youFallback;
  const partnerName =
    partnerProfile?.display_name?.trim() || dict.entryDetail.coViewerFallback;
  const tmdbPosterUrl = getTmdbPosterUrl(entry.movie.poster_path, "w500");
  const posterUrl = tmdbPosterUrl ?? entry.posterSignedUrl ?? null;
  const entryPhotos = entry.photos ?? [];
  const isPartnerHidden = Boolean(entry.partnerRating?.isHidden);
  const hasBothVisibleRatings =
    entry.myRating !== null &&
    entry.partnerRating !== null &&
    !isPartnerHidden;

  return (
    <NavShell initialUser={navUser}>
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>{dict.entryDetail.backToDiary}</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/entries/new?movieId=${entry.movie_id}`}>
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>{locale === "th" ? "บันทึกดูซ้ำ" : "Log rewatch"}</span>
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/entries/${entry.id}/edit`}>
                <Pencil className="size-3.5" aria-hidden="true" />
                <span>{dict.entryDetail.edit}</span>
              </Link>
            </Button>
            <DeleteEntryDialog
              entryId={entry.id}
              movieTitle={movieTitle}
            />
          </div>
        </div>

        {/* Hero Section */}
        <section className="grid gap-6 rounded-2xl border border-border/90 bg-card p-5 shadow-xs md:grid-cols-[220px_1fr] md:p-7">
          <div className="mx-auto w-44 md:mx-0 md:w-full">
            {posterUrl ? (
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-border/80 bg-muted shadow-sm">
                <Image
                  src={posterUrl}
                  alt={`${movieTitle} poster`}
                  fill
                  unoptimized
                  sizes="(max-width: 768px) 176px, 220px"
                  priority
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="flex aspect-[2/3] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/60 p-4 text-center text-muted-foreground">
                <Film className="size-8 text-primary/70" aria-hidden="true" />
                <span className="font-heading text-sm font-medium text-foreground">
                  {movieTitle}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {entry.movie.media_type === "tv" ? (
                  <Badge variant="default" className="text-xs">
                    {dict.entryCard.seriesBadge}
                  </Badge>
                ) : null}
                {entry.blind_rating ? (
                  <Badge variant="secondary" className="gap-1">
                    <EyeOff className="size-3" aria-hidden="true" />
                    <span>{dict.entryForm.blindRatingLabel}</span>
                  </Badge>
                ) : null}
                {movieGenres.map((genre) => (
                  <Badge key={genre} variant="outline">
                    {genre}
                  </Badge>
                ))}
              </div>

              <div>
                <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                  {movieTitle}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  {entry.movie.original_title &&
                  entry.movie.original_title !== movieTitle ? (
                    <span className="italic">{entry.movie.original_title}</span>
                  ) : null}
                  {entry.movie.year ? <span>{entry.movie.year}</span> : null}
                  {movieRuntimeMin ? (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5" aria-hidden="true" />
                      {movieRuntimeMin} {dict.entryDetail.min}
                    </span>
                  ) : null}
                  <TmdbRatingBadge rating={tmdbRating} size="sm" showScale />
                  <ImdbLinkBadge href={imdbUrl} />
                </div>
              </div>

              {movieOverview ? (
                <div className="space-y-1">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {dict.entryDetail.synopsis}
                  </p>
                  <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    {movieOverview}
                  </p>
                </div>
              ) : null}
            </div>

            {/* Metadata strip */}
            <dl className="grid gap-3 rounded-xl border border-dashed border-border bg-background/70 p-3.5 sm:grid-cols-3">
              <div>
                <dt className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  <Calendar className="size-3.5" aria-hidden="true" />
                  <span>{dict.entryDetail.watchedOn}</span>
                </dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {formatWatchedDate(entry.watched_on, locale)}
                </dd>
              </div>

              <div>
                <dt className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  <span>{dict.entryDetail.where}</span>
                </dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {entry.watched_where || "—"}
                </dd>
              </div>

              <div>
                <dt className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  <span>{dict.entryDetail.occasion}</span>
                </dt>
                <dd className="mt-1 text-sm font-medium text-foreground">
                  {entry.occasion || "—"}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Side-by-side Rating Badges + Combined Average / Difference */}
        <section aria-label="Ratings" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {/* My Rating Card */}
            <Card className="border-primary/30 bg-primary/5">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <ProfileAvatar
                      name={myName}
                      avatarUrl={myProfile?.avatarSignedUrl}
                      accentColor={myProfile?.accent_color}
                      fallbackColor="#A84B2F"
                      size="sm"
                    />
                    <span>{myName}</span>
                  </span>
                  <span className="inline-block size-2.5 rounded-full bg-primary" />
                </CardTitle>
              </CardHeader>
              <CardContent>
                {entry.myRating?.score !== null &&
                entry.myRating?.score !== undefined ? (
                  <div className="space-y-1.5">
                    <p className="font-heading text-3xl font-semibold tracking-tight text-primary tabular-nums">
                      {entry.myRating.score.toFixed(1)}{" "}
                      <span className="text-base font-normal text-muted-foreground">
                        / {RATING_MAX}
                      </span>
                    </p>
                    <StarRatingDisplay score={entry.myRating.score} size="sm" />
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {dict.entryDetail.notRatedYet}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Partner Rating Card (Read-only, never editable) */}
            <Card className="border-teal-700/25 bg-teal-700/5 dark:border-teal-400/25 dark:bg-teal-400/5">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-sm font-medium text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <ProfileAvatar
                      name={partnerName}
                      avatarUrl={partnerProfile?.avatarSignedUrl}
                      accentColor={partnerProfile?.accent_color}
                      fallbackColor="#4A7C7C"
                      size="sm"
                    />
                    <span>{partnerName}</span>
                  </span>
                  <span className="inline-block size-2.5 rounded-full bg-teal-700 dark:bg-teal-400" />
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isPartnerHidden ? (
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Lock className="size-4 shrink-0" aria-hidden="true" />
                    <span>{dict.entryDetail.hiddenUntilYouRate}</span>
                  </div>
                ) : entry.partnerRating?.score !== null &&
                  entry.partnerRating?.score !== undefined ? (
                  <div className="space-y-1.5">
                    <p className="font-heading text-3xl font-semibold tracking-tight text-teal-800 tabular-nums dark:text-teal-300">
                      {entry.partnerRating.score.toFixed(1)}{" "}
                      <span className="text-base font-normal text-muted-foreground">
                        / {RATING_MAX}
                      </span>
                    </p>
                    <StarRatingDisplay
                      score={entry.partnerRating.score}
                      size="sm"
                    />
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {dict.entryDetail.waitingForRating}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Combined Average & Difference */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {dict.entryDetail.together}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {hasBothVisibleRatings && entry.averageScore !== null ? (
                  <div className="space-y-1">
                    <p className="font-heading text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                      {formatAverage(entry.averageScore)}{" "}
                      <span className="text-base font-normal text-muted-foreground">
                        {dict.entryDetail.avg}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {entry.scoreDifference === 0
                        ? dict.entryDetail.exactAgreement
                        : `${entry.scoreDifference?.toFixed(1)} ${dict.entryDetail.ptDifference}`}
                    </p>
                  </div>
                ) : isPartnerHidden ? (
                  <p className="text-sm text-muted-foreground">
                    {dict.entryDetail.rateToReveal}
                  </p>
                ) : entry.averageScore !== null ? (
                  <div className="space-y-1">
                    <p className="font-heading text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                      {formatAverage(entry.averageScore)}{" "}
                      <span className="text-base font-normal text-muted-foreground">
                        {dict.entryDetail.soFar}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {dict.entryDetail.waitingForSecondRating}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {dict.entryDetail.noScoresYet}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Inline Rate Now / Edit Own Rating */}
          <MyRatingForm
            key={entry.myRating?.updated_at ?? "unrated"}
            entryId={entry.id}
            initialScore={entry.myRating?.score ?? null}
            initialNote={entry.myRating?.note ?? null}
            hasExistingRating={entry.myRating !== null}
            blindRatingActive={entry.blind_rating}
          />
        </section>

        {/* Two-Voice Notes */}
        <section aria-label="Individual notes" className="grid gap-4 md:grid-cols-2">
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="inline-flex items-center gap-2 text-base">
                <ProfileAvatar
                  name={myName}
                  avatarUrl={myProfile?.avatarSignedUrl}
                  accentColor={myProfile?.accent_color}
                  fallbackColor="#A84B2F"
                  size="sm"
                />
                <span>{dict.entryDetail.othersNote(myName)}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {entry.myRating?.note ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {entry.myRating.note}
                </p>
              ) : (
                <p className="text-sm italic text-muted-foreground">
                  {dict.entryDetail.noPersonalNoteAddedYet}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="border-teal-700/20 dark:border-teal-400/20">
            <CardHeader>
              <CardTitle className="inline-flex items-center gap-2 text-base">
                <ProfileAvatar
                  name={partnerName}
                  avatarUrl={partnerProfile?.avatarSignedUrl}
                  accentColor={partnerProfile?.accent_color}
                  fallbackColor="#4A7C7C"
                  size="sm"
                />
                <span>{dict.entryDetail.othersNote(partnerName)}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isPartnerHidden ? (
                <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <Lock className="size-4 shrink-0" aria-hidden="true" />
                  <span>{dict.entryDetail.hiddenNotePrompt}</span>
                </p>
              ) : entry.partnerRating?.note ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {entry.partnerRating.note}
                </p>
              ) : (
                <p className="text-sm italic text-muted-foreground">
                  {dict.entryDetail.noPersonalNoteYet}
                </p>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Shared Memory */}
        <Card className="border-dashed bg-card/80">
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2 text-base">
              <MessageSquareQuote
                className="size-4 text-primary"
                aria-hidden="true"
              />
              <span>{dict.entryDetail.sharedMemory}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {entry.shared_note ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                {entry.shared_note}
              </p>
            ) : (
              <p className="text-sm italic text-muted-foreground">
                {dict.entryDetail.noSharedNote}{" "}
                <Link
                  href={`/entries/${entry.id}/edit`}
                  className="font-medium text-primary underline underline-offset-4"
                >
                  {locale === "th" ? "เพิ่มเลย" : "Add one"}
                </Link>
              </p>
            )}
          </CardContent>
        </Card>

        {/* Private Photo Gallery */}
        {entryPhotos.length > 0 ? (
          <section aria-label="Entry photos" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 font-heading text-xl font-semibold tracking-tight">
                <Camera className="size-5 text-primary" aria-hidden="true" />
                <span>{dict.entryDetail.memoriesAndPhotos}</span>
              </h2>
              <Link
                href={`/entries/${entry.id}/edit`}
                className="text-xs font-medium text-primary underline underline-offset-4"
              >
                {locale === "th" ? "จัดการรูปภาพ" : "Manage photos"}
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {entryPhotos.map((photo, index) => (
                <figure
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-border/90 bg-card shadow-xs"
                >
                  <div className="relative aspect-[4/3] bg-muted">
                    {photo.signedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- Renders short-lived private Supabase signed URLs
                      <img
                        src={photo.signedUrl}
                        alt={
                          photo.caption ||
                          `${entry.movie.title} memory ${index + 1}`
                        }
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-xs text-muted-foreground">
                        <ImageOff className="size-5" aria-hidden="true" />
                        <span>Image unavailable</span>
                      </div>
                    )}
                  </div>
                  {photo.caption ? (
                    <figcaption className="border-t border-border/70 px-3.5 py-2.5 text-sm text-foreground">
                      {photo.caption}
                    </figcaption>
                  ) : null}
                </figure>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </NavShell>
  );
}
