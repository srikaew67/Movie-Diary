import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Calendar,
  Clock,
  Film,
  HeartHandshake,
  MapPin,
  PlusCircle,
  Scale,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";

import { LogMovieTrigger } from "@/components/log-movie-dialog";
import { NavShell } from "@/components/nav-shell";
import { StatsCharts } from "@/components/stats-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatWatchedDate } from "@/lib/date";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { getNavShellUser } from "@/lib/nav-user";
import { formatTotalRuntime, getDiaryStatsData } from "@/lib/stats";
import { localizeTmdbGenres } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

function formatScore(score: number | null): string {
  return score !== null ? score.toFixed(1) : "—";
}

export default async function StatsPage() {
  const [locale, data, navUser] = await Promise.all([
    getServerLocale(),
    getDiaryStatsData(),
    getNavShellUser(),
  ]);

  if (!data) {
    redirect("/login");
  }

  const dict = getDictionary(locale);

  const {
    ownerName,
    partnerName,
    ownerAccentColor,
    partnerAccentColor,
    availableYears,
    stats,
  } = data;

  return (
    <NavShell initialUser={navUser}>
      <div className="space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              {dict.stats.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              {dict.stats.subtitle}
            </p>
          </div>

          {availableYears.length > 0 ? (
            <nav
              aria-label="Yearly recaps"
              className="flex flex-wrap items-center gap-2"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                <span>{locale === "th" ? "สรุปประจำปี:" : "Yearly Recap:"}</span>
              </span>
              {availableYears.map((year) => (
                <Button key={year} asChild variant="outline" size="sm">
                  <Link href={`/recap/${year}`}>{year}</Link>
                </Button>
              ))}
            </nav>
          ) : null}
        </header>

        {stats.totalMovies === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border/90 bg-card/70 px-6 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Film className="size-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-heading text-xl font-semibold text-foreground">
                {dict.stats.emptyTitle}
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">
                {dict.stats.emptyDesc}
              </p>
            </div>
            <Button asChild className="gap-2">
              <LogMovieTrigger>
                <PlusCircle className="size-4" aria-hidden="true" />
                <span>{dict.home.logMovie}</span>
              </LogMovieTrigger>
            </Button>
          </div>
        ) : (
          <>
            <section
              aria-label="Summary metrics"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <Card className="border-border/90">
                <CardHeader className="pb-1">
                  <CardDescription className="flex items-center gap-1.5">
                    <Film className="size-4 text-primary" aria-hidden="true" />
                    <span>{dict.stats.totalMovies}</span>
                  </CardDescription>
                  <CardTitle className="text-3xl font-semibold tabular-nums">
                    {stats.totalMovies}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {dict.stats.filmsCount(stats.totalMovies)}
                </CardContent>
              </Card>

              <Card className="border-border/90">
                <CardHeader className="pb-1">
                  <CardDescription className="flex items-center gap-1.5">
                    <Clock className="size-4 text-primary" aria-hidden="true" />
                    <span>{dict.stats.hoursWatched}</span>
                  </CardDescription>
                  <CardTitle className="text-3xl font-semibold tabular-nums">
                    {formatTotalRuntime(stats.totalRuntimeMin)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground tabular-nums">
                  {dict.stats.totalMinutes(
                    stats.totalRuntimeMin.toLocaleString(),
                  )}
                </CardContent>
              </Card>

              <Card className="border-border/90">
                <CardHeader className="pb-1">
                  <CardDescription className="flex items-center gap-1.5">
                    <HeartHandshake
                      className="size-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>{dict.stats.tasteMatch}</span>
                  </CardDescription>
                  <CardTitle className="text-3xl font-semibold tabular-nums">
                    {stats.tasteMatchPct !== null
                      ? `${stats.tasteMatchPct}%`
                      : "—"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {stats.tasteMatchPct !== null
                    ? dict.stats.withinOnePt
                    : dict.stats.rateSameToCalc}
                </CardContent>
              </Card>

              <Card className="border-border/90">
                <CardHeader className="pb-1">
                  <CardDescription className="flex items-center gap-1.5">
                    <Star className="size-4 text-primary" aria-hidden="true" />
                    <span>{dict.stats.averageScores}</span>
                  </CardDescription>
                  <CardTitle className="text-3xl font-semibold tabular-nums">
                    {formatScore(stats.combinedAvg)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ backgroundColor: ownerAccentColor }}
                    />
                    <span>{ownerName}:</span>
                    <strong className="font-semibold text-foreground tabular-nums">
                      {formatScore(stats.ownerAvg)}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ backgroundColor: partnerAccentColor }}
                    />
                    <span>{partnerName}:</span>
                    <strong className="font-semibold text-foreground tabular-nums">
                      {formatScore(stats.partnerAvg)}
                    </strong>
                  </span>
                </CardContent>
              </Card>
            </section>

            <StatsCharts
              moviesPerMonth={stats.moviesPerMonth}
              favoriteGenres={stats.favoriteGenres}
            />

            <div className="grid gap-5 lg:grid-cols-2">
              <Card className="border-border/90">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Trophy
                      className="size-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>{dict.stats.topTogether}</span>
                  </CardTitle>
                  <CardDescription>
                    {dict.stats.topTogetherDesc}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {stats.top10Together.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
                      Score a few watched films to build your shared top 10.
                    </p>
                  ) : (
                    <ol className="divide-y divide-border/70">
                      {stats.top10Together.map((item, index) => (
                        <li key={item.entryId} className="py-2.5 first:pt-0 last:pb-0">
                          <Link
                            href={`/entries/${item.entryId}`}
                            className="group flex items-center justify-between gap-3 rounded-lg px-2 py-1 -mx-2 transition-colors hover:bg-muted/50"
                          >
                            <div className="flex min-w-0 items-baseline gap-2.5">
                              <span className="w-6 shrink-0 font-heading text-sm font-semibold text-primary tabular-nums">
                                #{index + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-heading text-sm font-semibold text-foreground group-hover:text-primary">
                                  {item.title}
                                  {item.year ? (
                                    <span className="ml-1.5 font-sans text-xs font-normal text-muted-foreground tabular-nums">
                                      ({item.year})
                                    </span>
                                  ) : null}
                                </p>
                                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar
                                      className="size-3"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {formatWatchedDate(item.watchedOn, locale)}
                                    </span>
                                  </span>
                                  <span>•</span>
                                  <span className="tabular-nums">
                                    {ownerName}: {formatScore(item.ownerScore)}{" "}
                                    / {partnerName}:{" "}
                                    {formatScore(item.partnerScore)}
                                  </span>
                                </p>
                              </div>
                            </div>

                            <Badge
                              variant="secondary"
                              className="shrink-0 font-heading text-sm font-semibold tabular-nums"
                            >
                              {item.averageScore.toFixed(1)}
                            </Badge>
                          </Link>
                        </li>
                      ))}
                    </ol>
                  )}
                </CardContent>
              </Card>

              <Card className="border-border/90">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Scale
                      className="size-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>{dict.stats.biggestDisagreements}</span>
                  </CardTitle>
                  <CardDescription>
                    {dict.stats.biggestDisagreementsDesc}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {stats.biggestDisagreements.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
                      No disagreements yet — films rated differently by both of
                      you will show up here.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border/70">
                      {stats.biggestDisagreements.map((item) => (
                        <li
                          key={item.entryId}
                          className="py-2.5 first:pt-0 last:pb-0"
                        >
                          <Link
                            href={`/entries/${item.entryId}`}
                            className="group flex items-center justify-between gap-3 rounded-lg px-2 py-1 -mx-2 transition-colors hover:bg-muted/50"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-heading text-sm font-semibold text-foreground group-hover:text-primary">
                                {item.title}
                                {item.year ? (
                                  <span className="ml-1.5 font-sans text-xs font-normal text-muted-foreground tabular-nums">
                                    ({item.year})
                                  </span>
                                ) : null}
                              </p>
                              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                                <span>
                                  {formatWatchedDate(item.watchedOn, locale)}
                                </span>
                                <span>•</span>
                                <span className="tabular-nums">
                                  {ownerName} {item.ownerScore.toFixed(1)} vs{" "}
                                  {partnerName} {item.partnerScore.toFixed(1)}
                                </span>
                              </p>
                            </div>

                            <Badge
                              variant="outline"
                              className="shrink-0 font-heading text-xs font-semibold tabular-nums"
                            >
                              Δ {item.absDiff.toFixed(1)}
                            </Badge>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Card className="border-border/90">
                <CardHeader>
                  <CardTitle className="text-lg">
                    {dict.stats.favoriteGenres}
                  </CardTitle>
                  <CardDescription>
                    {dict.stats.mostWatchedGenres}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {stats.favoriteGenres.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
                      —
                    </p>
                  ) : (
                    <ul className="divide-y divide-border/70">
                      {stats.favoriteGenres.map((genre) => (
                        <li
                          key={genre.genre}
                          className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0"
                        >
                          <span className="font-medium text-foreground">
                            {localizeTmdbGenres([genre.genre], locale)[0] ??
                              genre.genre}
                          </span>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                            <span>{dict.stats.filmsCount(genre.count)}</span>
                            <Badge variant="secondary" className="tabular-nums">
                              {genre.avgScore !== null
                                ? `${dict.stats.avgPrefix} ${genre.avgScore.toFixed(1)}`
                                : dict.entryDetail.noScoresYet}
                            </Badge>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card className="border-border/90">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <MapPin
                      className="size-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>{dict.stats.favoritePlaces}</span>
                  </CardTitle>
                  <CardDescription>
                    {dict.stats.favoritePlacesDesc}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {stats.topPlaces.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
                      —
                    </p>
                  ) : (
                    <ul className="divide-y divide-border/70">
                      {stats.topPlaces.map((place) => (
                        <li
                          key={place.place}
                          className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0"
                        >
                          <span className="font-medium text-foreground">
                            {place.place}
                          </span>
                          <Badge variant="secondary" className="tabular-nums">
                            {dict.stats.filmsCount(place.count)}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </NavShell>
  );
}
