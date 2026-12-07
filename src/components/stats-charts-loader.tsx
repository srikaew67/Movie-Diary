"use client";

import dynamic from "next/dynamic";

import type { StatsChartsProps } from "@/components/stats-charts";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Accessible loading skeleton displayed while the Recharts bundle loads on the client.
 */
export function StatsChartsSkeleton() {
  return (
    <section
      role="status"
      aria-busy="true"
      aria-label="Loading diary charts"
      className="grid gap-5 lg:grid-cols-2"
    >
      <span className="sr-only">Loading diary charts...</span>
      {[0, 1].map((card) => (
        <Card key={card} aria-hidden="true" className="border-border/90">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-56" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-64 w-full rounded-lg" />
          </CardContent>
        </Card>
      ))}
    </section>
  );
}

const DynamicStatsCharts = dynamic<StatsChartsProps>(
  () => import("@/components/stats-charts").then((mod) => mod.StatsCharts),
  {
    ssr: false,
    loading: () => <StatsChartsSkeleton />,
  },
);

/**
 * Client-only lazy loader for `StatsCharts` so `recharts` stays out of SSR and initial route bundles.
 */
export function StatsChartsLoader(props: StatsChartsProps) {
  return <DynamicStatsCharts {...props} />;
}
