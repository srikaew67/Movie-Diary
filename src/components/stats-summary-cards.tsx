import { Clock, Film, HeartHandshake, Star } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { COPY } from "@/lib/copy";
import { formatTotalRuntime, type DiaryStats } from "@/lib/stats";

export interface StatsSummaryCardsProps {
  ariaLabel: string;
  moviesLabel: string;
  hoursLabel: string;
  tasteMatchLabel: string;
  averageScoresLabel: string;
  ownerLabel: string;
  partnerLabel: string;
  ownerAccentColor: string;
  partnerAccentColor: string;
  stats: Pick<
    DiaryStats,
    | "totalMovies"
    | "totalRuntimeMin"
    | "tasteMatchPct"
    | "combinedAvg"
    | "ownerAvg"
    | "partnerAvg"
  >;
}

function formatScore(score: number | null): string {
  return score !== null ? score.toFixed(1) : "—";
}

/**
 * Four-card summary KPI strip shared by `/stats` and `/recap/[year]`.
 */
export function StatsSummaryCards({
  ariaLabel,
  moviesLabel,
  hoursLabel,
  tasteMatchLabel,
  averageScoresLabel,
  ownerLabel,
  partnerLabel,
  ownerAccentColor,
  partnerAccentColor,
  stats,
}: StatsSummaryCardsProps) {
  return (
    <section
      aria-label={ariaLabel}
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <Card className="border-border/90">
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center gap-1.5">
            <Film className="size-4 text-primary" aria-hidden="true" />
            <span>{moviesLabel}</span>
          </CardDescription>
          <CardTitle className="text-3xl font-semibold tabular-nums">
            {stats.totalMovies}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          {COPY.stats.filmsCount(stats.totalMovies)}
        </CardContent>
      </Card>

      <Card className="border-border/90">
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center gap-1.5">
            <Clock className="size-4 text-primary" aria-hidden="true" />
            <span>{hoursLabel}</span>
          </CardDescription>
          <CardTitle className="text-3xl font-semibold tabular-nums">
            {formatTotalRuntime(stats.totalRuntimeMin)}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground tabular-nums">
          {COPY.stats.totalMinutes(stats.totalRuntimeMin.toLocaleString())}
        </CardContent>
      </Card>

      <Card className="border-border/90">
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center gap-1.5">
            <HeartHandshake
              className="size-4 text-primary"
              aria-hidden="true"
            />
            <span>{tasteMatchLabel}</span>
          </CardDescription>
          <CardTitle className="text-3xl font-semibold tabular-nums">
            {stats.tasteMatchPct !== null ? `${stats.tasteMatchPct}%` : "—"}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          {stats.tasteMatchPct !== null
            ? COPY.stats.withinOnePt
            : COPY.stats.rateSameToCalc}
        </CardContent>
      </Card>

      <Card className="border-border/90">
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center gap-1.5">
            <Star className="size-4 text-primary" aria-hidden="true" />
            <span>{averageScoresLabel}</span>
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
  );
}
