import Link from "next/link";
import { Calendar, Flame, Trophy } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { COPY } from "@/lib/copy";
import { formatWatchedDate } from "@/lib/date";
import type { DiaryEntry } from "@/lib/entries";
import type { MonthlyCount, TopTogetherEntry } from "@/lib/stats";

export interface RecapHighlightsProps {
  topMovie: TopTogetherEntry | null;
  firstMovie: DiaryEntry | null;
  lastMovie: DiaryEntry | null;
  busiestMonth: MonthlyCount | null;
}

/**
 * Four-card highlight strip for `/recap/[year]` (Top Pick, First/Latest Watch, Busiest Month).
 */
export function RecapHighlights({
  topMovie,
  firstMovie,
  lastMovie,
  busiestMonth,
}: RecapHighlightsProps) {
  return (
    <section
      aria-label="Year highlights"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <Card className="border-border/90">
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center gap-1.5">
            <Trophy className="size-4 text-primary" aria-hidden="true" />
            <span>{COPY.recap.topPick}</span>
          </CardDescription>
          <CardTitle className="line-clamp-2 wrap-anywhere text-lg font-semibold">
            {topMovie ? (
              <Link
                href={`/entries/${topMovie.entryId}`}
                className="hover:text-primary"
              >
                {topMovie.title}
              </Link>
            ) : (
              COPY.entryDetail.noScoresYet
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground tabular-nums">
          {topMovie
            ? COPY.recap.combinedScore(topMovie.averageScore.toFixed(1))
            : COPY.recap.crownFavorite}
        </CardContent>
      </Card>

      <Card className="border-border/90">
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center gap-1.5">
            <Calendar className="size-4 text-primary" aria-hidden="true" />
            <span>{COPY.recap.firstScreening}</span>
          </CardDescription>
          <CardTitle className="line-clamp-2 wrap-anywhere text-lg font-semibold">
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
          {firstMovie ? formatWatchedDate(firstMovie.watched_on, "en") : "—"}
        </CardContent>
      </Card>

      <Card className="border-border/90">
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center gap-1.5">
            <Calendar className="size-4 text-primary" aria-hidden="true" />
            <span>{COPY.recap.lastScreening}</span>
          </CardDescription>
          <CardTitle className="line-clamp-2 wrap-anywhere text-lg font-semibold">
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
          {lastMovie ? formatWatchedDate(lastMovie.watched_on, "en") : "—"}
        </CardContent>
      </Card>

      <Card className="border-border/90">
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center gap-1.5">
            <Flame className="size-4 text-primary" aria-hidden="true" />
            <span>{COPY.recap.busiestMonth}</span>
          </CardDescription>
          <CardTitle className="text-lg font-semibold">
            {busiestMonth ? busiestMonth.label : "—"}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground tabular-nums">
          {busiestMonth ? COPY.recap.screenings(busiestMonth.count) : "—"}
        </CardContent>
      </Card>
    </section>
  );
}
