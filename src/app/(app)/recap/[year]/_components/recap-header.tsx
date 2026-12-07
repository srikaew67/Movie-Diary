import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { COPY } from "@/lib/copy";

export interface RecapHeaderProps {
  year: number;
  switcherYears: number[];
}

/**
 * Header with back link, year switcher navigation, and title for `/recap/[year]`.
 */
export function RecapHeader({ year, switcherYears }: RecapHeaderProps) {
  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
          <Link href="/stats">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>{COPY.recap.viewAllTimeStats}</span>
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
          <span>{COPY.recap.eyebrow}</span>
        </p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          {COPY.recap.title(year)}
        </h1>
        <p className="text-sm text-muted-foreground">
          {COPY.recap.subtitle(year)}
        </p>
      </div>
    </header>
  );
}
