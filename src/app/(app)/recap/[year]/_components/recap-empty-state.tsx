import Link from "next/link";
import { Film, PlusCircle } from "lucide-react";

import { LogMovieTrigger } from "@/components/log-movie-dialog";
import { Button } from "@/components/ui/button";
import { COPY } from "@/lib/copy";

export interface RecapEmptyStateProps {
  year: number;
}

/**
 * Empty state shown on `/recap/[year]` when no entries were logged in `year`.
 */
export function RecapEmptyState({ year }: RecapEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border/90 bg-card/70 px-6 py-14 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Film className="size-6" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h2 className="font-heading text-xl font-semibold text-foreground">
          {COPY.recap.emptyTitle(year)}
        </h2>
        <p className="max-w-md text-sm text-muted-foreground">
          {COPY.recap.emptyDesc(year)}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button asChild className="gap-2">
          <LogMovieTrigger>
            <PlusCircle className="size-4" aria-hidden="true" />
            <span>{COPY.home.logMovie}</span>
          </LogMovieTrigger>
        </Button>
        <Button asChild variant="outline">
          <Link href="/stats">{COPY.recap.backToAllTimeStats}</Link>
        </Button>
      </div>
    </div>
  );
}
