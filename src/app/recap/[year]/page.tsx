import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Film,
  Flame,
  HeartHandshake,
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
import { getYearlyRecap, isValidRecapYear } from "@/lib/recap";
import { formatTotalRuntime } from "@/lib/stats";

export const dynamic = "force-dynamic";

interface YearlyRecapPageProps {
  params: Promise<{ year: string }>;
}

const FOUR_DIGIT_YEAR = /^\d{4}$/;

function parseYearParam(rawYear: string): number | null {
  if (!FOUR_DIGIT_YEAR.test(rawYear)) {
    return null;
  }
  const parsed = Number.parseInt(rawYear, 10);
  return isValidRecapYear(parsed) ? parsed : null;
}

function formatScore(score: number | null): string {
  return score !== null ? score.toFixed(1) : "—";
}

export default async function YearlyRecapPage({
  params,
}: YearlyRecapPageProps) {
  const { year: rawYear } = await params;
  const year = parseYearParam(rawYear);

  if (year === null) {
    notFound();
  }

  const [locale, recap, navUser] = await Promise.all([
    getServerLocale(),
    getYearlyRecap(year),
    getNavShellUser(),
  ]);
  if (!recap) {
    redirect("/login");
  }
  const dict = getDictionary(locale);

  const {
    stats,
    availableYears,
    ownerLabel,
    partnerLabel,
    ownerAccentColor,
    partnerAccentColor,
    topMovie,
    firstMovie,
    lastMovie,
    busiestMonth,
  } = recap;

  const switcherYears = availableYears.includes(year)
    ? availableYears
    : [year, ...availableYears].sort((a, b) => b - a);

  return (
    <NavShell initialUser={navUser}>
      <div className="space-y-8">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
              <Link href="/stats">
                <ArrowLeft className="size-4" aria-hidden="true" />
                <span>{dict.recap.viewAllTimeStats}</span>
              </Link>
            </Button>

            {switcherYears.length > 0 ? (
              <nav
                aria-label="Year switcher"
                className="flex flex-wrap items-center gap-2"
              >
                {switcherYears.map((availableYear) => {
                  const isCurrent = availableYear === year;
                  return (
                    <Button
                      key={availableYear}
                      asChild
                      variant={isCurrent ? "default" : "outline"}
                      size="sm"
                    >
                      <Link
                        href={`/recap/${availableYear}`}
                        aria-current={isCurrent ? "page" : undefined}
                      >
                        {availableYear}
                      </Link>
                    </Button>
                  );
                })}
              </nav>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-primary uppercase">
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>{dict.recap.eyebrow}</span>
            </p>
            <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              {dict.recap.title(year)}
            </h1>
            <p className="text-sm text-muted-foreground">
              {dict.recap.subtitle(year)}
            </p>
          </div>
        </header>

        {stats.totalMovies === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border/90 bg-card/70 px-6 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Film className="size-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-heading text-xl font-semibold text-foreground">
                No movies logged for {year} yet
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">
                Once you log a screening watched in {year}, your highlights,
                monthly cadence, and shared rankings will appear here.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button asChild className="gap-2">
                <LogMovieTrigger>
                  <PlusCircle className="size-4" aria-hidden="true" />
                  <span>{dict.home.logMovie}</span>
                </LogMovieTrigger>
              </Button>
              <Button asChild variant="outline">
                <Link href="/stats">Back to all-time stats</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <section
              aria-label="Yearly summary metrics"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <Card className="border-border/90">
                <CardHeader className="pb-1">
                  <CardDescription className="flex items-center gap-1.5">
                    <Film className="size-4 text-primary" aria-hidden="true" />
                    <span>{dict.recap.filmsWatched}</span>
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
                    <span>{dict.recap.hoursTogether}</span>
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
                    <span>{dict.recap.tasteMatch}</span>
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
                    <span>{dict.recap.averageScores}</span>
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
                    <span>{ownerLabel}:</span>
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
                    <span>{partnerLabel}:</span>
                    <strong className="font-semibold text-foreground tabular-nums">
                      {formatScore(stats.partnerAvg)}
                    </strong>
                  </span>
                </CardContent>
              </Card>
            </section>

            <section
              aria-label="Year highlights"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <Card className="border-border/90">
                <CardHeader className="pb-1">
                  <CardDescription className="flex items-center gap-1.5">
                    <Trophy className="size-4 text-primary" aria-hidden="true" />
                    <span>{dict.recap.topPick}</span>
                  </CardDescription>
                  <CardTitle className="truncate text-lg font-semibold">
                    {topMovie ? (
                      <Link
                        href={`/entries/${topMovie.entryId}`}
                        className="hover:text-primary"
                      >
                        {topMovie.title}
                      </Link>
                    ) : (
                      dict.entryDetail.noScoresYet
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground tabular-nums">
                  {topMovie
                    ? dict.recap.combinedScore(topMovie.averageScore.toFixed(1))
                    : dict.recap.crownFavorite}
                </CardContent>
              </Card>

              <Card className="border-border/90">
                <CardHeader className="pb-1">
                  <CardDescription className="flex items-center gap-1.5">
                    <Calendar
                      className="size-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>{dict.recap.firstScreening}</span>
                  </CardDescription>
                  <CardTitle className="truncate text-lg font-semibold">
                    {firstMovie ? (
                      <Link
                        href={`/entries/${firstMovie.id}`}
                        className="hover:text-primary"
                      >
                        {firstMovie.movie.title}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {firstMovie
                    ? formatWatchedDate(firstMovie.watched_on, locale)
                    : "—"}
                </CardContent>
              </Card>

              <Card className="border-border/90">
                <CardHeader className="pb-1">
                  <CardDescription className="flex items-center gap-1.5">
                    <Calendar
                      className="size-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>{dict.recap.lastScreening}</span>
                  </CardDescription>
                  <CardTitle className="truncate text-lg font-semibold">
                    {lastMovie ? (
                      <Link
                        href={`/entries/${lastMovie.id}`}
                        className="hover:text-primary"
                      >
                        {lastMovie.movie.title}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {lastMovie
                    ? formatWatchedDate(lastMovie.watched_on, locale)
                    : "—"}
                </CardContent>
              </Card>

              <Card className="border-border/90">
                <CardHeader className="pb-1">
                  <CardDescription className="flex items-center gap-1.5">
                    <Flame className="size-4 text-primary" aria-hidden="true" />
                    <span>{dict.recap.busiestMonth}</span>
                  </CardDescription>
                  <CardTitle className="text-lg font-semibold">
                    {busiestMonth ? busiestMonth.label : "—"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground tabular-nums">
                  {busiestMonth
                    ? dict.recap.screenings(busiestMonth.count)
                    : "—"}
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
                    <span>{dict.recap.topOfYear(year)}</span>
                  </CardTitle>
                  <CardDescription>
                    {dict.stats.topTogetherDesc}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {stats.top10Together.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
                      Score watched films from {year} to build your top 10.
                    </p>
                  ) : (
                    <ol className="divide-y divide-border/70">
                      {stats.top10Together.map((item, index) => (
                        <li
                          key={item.entryId}
                          className="py-2.5 first:pt-0 last:pb-0"
                        >
                          <Link
                            href={`/entries/${item.entryId}`}
                            className="group -mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-1 transition-colors hover:bg-muted/50"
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
                                  <span>
                                    {formatWatchedDate(item.watchedOn, locale)}
                                  </span>
                                  <span>•</span>
                                  <span className="tabular-nums">
                                    {ownerLabel}: {formatScore(item.ownerScore)}{" "}
                                    / {partnerLabel}:{" "}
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
                      No disagreements recorded for {year} yet.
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
                            className="group -mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-1 transition-colors hover:bg-muted/50"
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
                                  {ownerLabel} {item.ownerScore.toFixed(1)} vs{" "}
                                  {partnerLabel} {item.partnerScore.toFixed(1)}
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
          </>
        )}
      </div>
    </NavShell>
  );
}
