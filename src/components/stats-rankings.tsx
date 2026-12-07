import Link from "next/link";
import { Calendar, Scale, Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { COPY } from "@/lib/copy";
import { formatWatchedDate } from "@/lib/date";
import type { BiggestDisagreement, TopTogetherEntry } from "@/lib/stats";

export interface StatsRankingsProps {
  topTitle: string;
  topEmptyText: string;
  disagreementsEmptyText: string;
  top10Together: TopTogetherEntry[];
  biggestDisagreements: BiggestDisagreement[];
  ownerLabel: string;
  partnerLabel: string;
  showTopCalendarIcon?: boolean;
}

function formatScore(score: number | null): string {
  return score !== null ? score.toFixed(1) : "—";
}

/**
 * Shared two-column ranking section displaying Top 10 Together and Biggest Disagreements.
 */
export function StatsRankings({
  topTitle,
  topEmptyText,
  disagreementsEmptyText,
  top10Together,
  biggestDisagreements,
  ownerLabel,
  partnerLabel,
  showTopCalendarIcon = false,
}: StatsRankingsProps) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="border-border/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Trophy className="size-4 text-primary" aria-hidden="true" />
            <span>{topTitle}</span>
          </CardTitle>
          <CardDescription>{COPY.stats.topTogetherDesc}</CardDescription>
        </CardHeader>
        <CardContent>
          {top10Together.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
              {topEmptyText}
            </p>
          ) : (
            <ol className="divide-y divide-border/70">
              {top10Together.map((item, index) => (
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
                          <span
                            className={
                              showTopCalendarIcon
                                ? "inline-flex items-center gap-1"
                                : undefined
                            }
                          >
                            {showTopCalendarIcon ? (
                              <Calendar
                                className="size-3"
                                aria-hidden="true"
                              />
                            ) : null}
                            <span>{formatWatchedDate(item.watchedOn, "en")}</span>
                          </span>
                          <span>•</span>
                          <span className="tabular-nums">
                            {ownerLabel}: {formatScore(item.ownerScore)} /{" "}
                            {partnerLabel}: {formatScore(item.partnerScore)}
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
            <Scale className="size-4 text-primary" aria-hidden="true" />
            <span>{COPY.stats.biggestDisagreements}</span>
          </CardTitle>
          <CardDescription>
            {COPY.stats.biggestDisagreementsDesc}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {biggestDisagreements.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
              {disagreementsEmptyText}
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {biggestDisagreements.map((item) => (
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
                        <span>{formatWatchedDate(item.watchedOn, "en")}</span>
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
  );
}
