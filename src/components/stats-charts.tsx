"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useI18n } from "@/components/i18n-provider";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { GenreStat, MonthlyCount } from "@/lib/stats";
import { localizeTmdbGenres } from "@/lib/tmdb";

export interface StatsChartsProps {
  moviesPerMonth: MonthlyCount[];
  favoriteGenres: GenreStat[];
}

interface ChartTooltipPayloadItem {
  value?: number;
  payload?: {
    label?: string;
    genre?: string;
    avgScore?: number | null;
  };
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  kind: "month" | "genre";
}

function ChartTooltip({ active, payload, kind }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const first = payload[0];
  const count = first?.value ?? 0;

  if (kind === "month") {
    return (
      <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-card-foreground shadow-sm">
        <p className="font-heading font-semibold">
          {first?.payload?.label ?? ""}
        </p>
        <p className="text-muted-foreground tabular-nums">
          {count} {count === 1 ? "film" : "films"} watched
        </p>
      </div>
    );
  }

  const avgScore = first?.payload?.avgScore;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-card-foreground shadow-sm">
      <p className="font-heading font-semibold">{first?.payload?.genre ?? ""}</p>
      <p className="text-muted-foreground tabular-nums">
        {count} {count === 1 ? "film" : "films"}
        {avgScore !== null && avgScore !== undefined
          ? ` • Avg ${avgScore.toFixed(1)}`
          : ""}
      </p>
    </div>
  );
}

/**
 * Interactive Recharts visualizations for monthly watch cadence and favorite genres.
 */
export function StatsCharts({
  moviesPerMonth,
  favoriteGenres,
}: StatsChartsProps) {
  const { locale, dict } = useI18n();
  const topGenres = favoriteGenres.slice(0, 8).map((item) => ({
    ...item,
    genre: localizeTmdbGenres([item.genre], locale)[0] ?? item.genre,
  }));

  return (
    <section
      aria-label="Diary charts"
      className="grid gap-5 lg:grid-cols-2"
    >
      <Card className="border-border/90">
        <CardHeader>
          <CardTitle className="text-lg">{dict.stats.moviesPerMonth}</CardTitle>
          <CardDescription>{dict.stats.monthlyRhythm}</CardDescription>
        </CardHeader>
        <CardContent>
          {moviesPerMonth.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 text-center text-sm text-muted-foreground">
              Log films with watch dates to see your monthly cadence.
            </div>
          ) : (
            <div className="h-64 w-full min-w-0" data-testid="movies-per-month-chart">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 480, height: 256 }}
              >
                <BarChart
                  data={moviesPerMonth}
                  margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    width={36}
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                    content={<ChartTooltip kind="month" />}
                  />
                  <Bar
                    dataKey="count"
                    name="Films watched"
                    fill="var(--primary)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/90">
        <CardHeader>
          <CardTitle className="text-lg">{dict.stats.favoriteGenres}</CardTitle>
          <CardDescription>{dict.stats.mostWatchedGenres}</CardDescription>
        </CardHeader>
        <CardContent>
          {topGenres.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border/80 bg-muted/30 px-4 text-center text-sm text-muted-foreground">
              Genre breakdowns appear once logged films include genres.
            </div>
          ) : (
            <div className="h-64 w-full min-w-0" data-testid="favorite-genres-chart">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 480, height: 256 }}
              >
                <BarChart
                  data={topGenres}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="genre"
                    width={96}
                    tick={{ fontSize: 12, fill: "var(--foreground)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                    content={<ChartTooltip kind="genre" />}
                  />
                  <Bar
                    dataKey="count"
                    name="Films"
                    fill="#4A7C7C"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
