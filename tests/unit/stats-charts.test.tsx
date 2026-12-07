import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatsCharts } from "@/components/stats-charts";
import {
  StatsChartsLoader,
  StatsChartsSkeleton,
} from "@/components/stats-charts-loader";

describe("StatsCharts", () => {
  it("renders empty states cleanly when no chart data is available", () => {
    render(<StatsCharts moviesPerMonth={[]} favoriteGenres={[]} />);

    expect(screen.getByText("Movies per Month")).toBeInTheDocument();
    expect(screen.getByText("Favorite Genres")).toBeInTheDocument();
    expect(
      screen.getByText(/save memories with watch dates/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/genre breakdowns appear/i),
    ).toBeInTheDocument();
  });

  it("renders Recharts containers cleanly when chart data is provided", () => {
    render(
      <StatsCharts
        moviesPerMonth={[
          { month: "2026-11", label: "Nov 2026", count: 3 },
          { month: "2026-12", label: "Dec 2026", count: 2 },
        ]}
        favoriteGenres={[
          { genre: "Drama", count: 4, avgScore: 8.5 },
          { genre: "Sci-Fi", count: 2, avgScore: 9.0 },
        ]}
      />,
    );

    expect(screen.getByTestId("movies-per-month-chart")).toBeInTheDocument();
    expect(screen.getByTestId("favorite-genres-chart")).toBeInTheDocument();
  });
});

describe("StatsChartsLoader", () => {
  it("renders an accessible loading skeleton fallback", () => {
    render(<StatsChartsSkeleton />);

    const status = screen.getByRole("status", {
      name: /loading diary charts/i,
    });
    expect(status).toBeInTheDocument();
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Loading diary charts...")).toBeInTheDocument();
  });

  it("dynamically loads and renders StatsCharts", async () => {
    render(
      <StatsChartsLoader
        moviesPerMonth={[{ month: "2026-12", label: "Dec 2026", count: 2 }]}
        favoriteGenres={[{ genre: "Drama", count: 2, avgScore: 8.0 }]}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId("movies-per-month-chart")).toBeInTheDocument();
    });
    expect(screen.getByTestId("favorite-genres-chart")).toBeInTheDocument();
  });
});
