import Link from "next/link";
import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { COPY } from "@/lib/copy";

export interface StatsHeaderProps {
  availableYears: number[];
}

/**
 * Header and yearly recap navigation links for `/stats`.
 */
export function StatsHeader({ availableYears }: StatsHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          {COPY.stats.title}
        </h1>
        <p className="text-sm text-muted-foreground">{COPY.stats.subtitle}</p>
      </div>

      {availableYears.length > 0 ? (
        <nav
          aria-label="Yearly recaps"
          className="flex flex-wrap items-center gap-2"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
            <span>Yearly Recap:</span>
          </span>
          {availableYears.map((year) => (
            <Button key={year} asChild variant="outline" size="sm">
              <Link href={`/recap/${year}`}>{year}</Link>
            </Button>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
