import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { StatsCharts } from "@/components/stats-charts";

vi.mock("recharts", () => ({
  ResponsiveContainer: () => null,
  BarChart: () => null,
  Bar: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

it("provides exact monthly and genre data without hovering", () => {
  render(
    <StatsCharts
      moviesPerMonth={[{ month: "2026-01", label: "Jan", count: 3 }]}
      favoriteGenres={[{ genre: "Drama", count: 2, avgScore: 4.5 }]}
    />,
  );
  for (const summary of screen.getAllByText(/view data/i)) summary.click();
  expect(screen.getByRole("row", { name: /Jan 3/ })).toBeVisible();
  expect(screen.getByRole("row", { name: /Drama 2 4.5/ })).toBeVisible();
});
