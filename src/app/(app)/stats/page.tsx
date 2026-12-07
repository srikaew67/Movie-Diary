import { redirect } from "next/navigation";

import { StatsEmptyState } from "@/app/(app)/stats/_components/stats-empty-state";
import { StatsGenresPlaces } from "@/app/(app)/stats/_components/stats-genres-places";
import { StatsHeader } from "@/app/(app)/stats/_components/stats-header";
import { StatsChartsLoader } from "@/components/stats-charts-loader";
import { StatsRankings } from "@/components/stats-rankings";
import { StatsSummaryCards } from "@/components/stats-summary-cards";
import { COPY } from "@/lib/copy";
import { getDiaryStatsData } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function StatsPage() {
  const data = await getDiaryStatsData();

  if (!data) {
    redirect("/login");
  }

  const {
    ownerName,
    partnerName,
    ownerAccentColor,
    partnerAccentColor,
    availableYears,
    stats,
  } = data;

  return (
    <div className="space-y-8">
      <StatsHeader availableYears={availableYears} />

      {stats.totalMovies === 0 ? (
        <StatsEmptyState />
      ) : (
        <>
          <StatsSummaryCards
            ariaLabel="Summary metrics"
            moviesLabel={COPY.stats.totalMovies}
            hoursLabel={COPY.stats.hoursWatched}
            tasteMatchLabel={COPY.stats.tasteMatch}
            averageScoresLabel={COPY.stats.averageScores}
            ownerLabel={ownerName}
            partnerLabel={partnerName}
            ownerAccentColor={ownerAccentColor}
            partnerAccentColor={partnerAccentColor}
            stats={stats}
          />

          <StatsChartsLoader
            moviesPerMonth={stats.moviesPerMonth}
            favoriteGenres={stats.favoriteGenres}
          />

          <StatsRankings
            topTitle={COPY.stats.topTogether}
            topEmptyText={COPY.stats.topTogetherEmpty}
            disagreementsEmptyText={COPY.stats.disagreementsEmpty}
            top10Together={stats.top10Together}
            biggestDisagreements={stats.biggestDisagreements}
            ownerLabel={ownerName}
            partnerLabel={partnerName}
            showTopCalendarIcon
          />

          <StatsGenresPlaces
            favoriteGenres={stats.favoriteGenres}
            topPlaces={stats.topPlaces}
          />
        </>
      )}
    </div>
  );
}
