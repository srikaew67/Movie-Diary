import { Film, PlusCircle } from "lucide-react";

import { LogMovieTrigger } from "@/components/log-movie-dialog";
import { Button } from "@/components/ui/button";
import { COPY } from "@/lib/copy";

/**
 * Empty state shown on `/stats` before any diary entries are logged.
 */
export function StatsEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border/90 bg-card/70 px-6 py-14 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Film className="size-6" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h2 className="font-heading text-xl font-semibold text-foreground">
          {COPY.stats.emptyTitle}
        </h2>
        <p className="max-w-md text-sm text-muted-foreground">
          {COPY.stats.emptyDesc}
        </p>
      </div>
      <Button asChild className="gap-2">
        <LogMovieTrigger>
          <PlusCircle className="size-4" aria-hidden="true" />
          <span>{COPY.home.logMovie}</span>
        </LogMovieTrigger>
      </Button>
    </div>
  );
}
