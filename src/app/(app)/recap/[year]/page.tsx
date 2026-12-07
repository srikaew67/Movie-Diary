import { notFound, redirect } from "next/navigation";

import { RecapEmptyState } from "@/app/(app)/recap/[year]/_components/recap-empty-state";
import { RecapHeader } from "@/app/(app)/recap/[year]/_components/recap-header";
import { RecapHighlights } from "@/app/(app)/recap/[year]/_components/recap-highlights";
import { StatsChartsLoader } from "@/components/stats-charts-loader";
import { StatsRankings } from "@/components/stats-rankings";
import { StatsSummaryCards } from "@/components/stats-summary-cards";
import { COPY } from "@/lib/copy";
import { getYearlyRecap, isValidRecapYear } from "@/lib/recap";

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

export default async function YearlyRecapPage({
  params,
}: YearlyRecapPageProps) {
  const { year: rawYear } = await params;
  const year = parseYearParam(rawYear);

  if (year === null) {
    notFound();
  }

  const recap = await getYearlyRecap(year);
  if (!recap) {
    redirect("/login");
  }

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
    <div className="space-y-8">
      <RecapHeader year={year} switcherYears={switcherYears} />

      {stats.totalMovies === 0 ? (
        <RecapEmptyState year={year} />
      ) : (
        <>
          <StatsSummaryCards
            ariaLabel="Yearly summary metrics"
            moviesLabel={COPY.recap.filmsWatched}
            hoursLabel={COPY.recap.hoursTogether}
            tasteMatchLabel={COPY.recap.tasteMatch}
            averageScoresLabel={COPY.recap.averageScores}
            ownerLabel={ownerLabel}
            partnerLabel={partnerLabel}
            ownerAccentColor={ownerAccentColor}
            partnerAccentColor={partnerAccentColor}
            stats={stats}
          />

          <RecapHighlights
            topMovie={topMovie}
            firstMovie={firstMovie}
            lastMovie={lastMovie}
            busiestMonth={busiestMonth}
          />

          <StatsChartsLoader
            moviesPerMonth={stats.moviesPerMonth}
            favoriteGenres={stats.favoriteGenres}
          />

          <StatsRankings
            topTitle={COPY.recap.topOfYear(year)}
            topEmptyText={COPY.recap.topTogetherEmpty(year)}
            disagreementsEmptyText={COPY.recap.disagreementsEmpty(year)}
            top10Together={stats.top10Together}
            biggestDisagreements={stats.biggestDisagreements}
            ownerLabel={ownerLabel}
            partnerLabel={partnerLabel}
          />
        </>
      )}
    </div>
  );
}
