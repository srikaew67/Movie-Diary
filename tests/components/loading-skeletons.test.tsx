import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import DiaryLoading from "@/app/(app)/loading";
import ExploreLoading from "@/app/(app)/explore/loading";
import WatchlistLoading from "@/app/(app)/watchlist/loading";
import StatsLoading from "@/app/(app)/stats/loading";
import SettingsLoading from "@/app/(app)/settings/loading";
import RecapLoading from "@/app/(app)/recap/[year]/loading";
import NewEntryLoading from "@/app/(app)/entries/new/loading";
import EntryDetailLoading from "@/app/(app)/entries/[id]/loading";

const LOADING_ROUTES = [
  { name: "diary", Component: DiaryLoading },
  { name: "explore", Component: ExploreLoading },
  { name: "watchlist", Component: WatchlistLoading },
  { name: "stats", Component: StatsLoading },
  { name: "settings", Component: SettingsLoading },
  { name: "recap/[year]", Component: RecapLoading },
  { name: "entries/new", Component: NewEntryLoading },
  { name: "entries/[id]", Component: EntryDetailLoading },
];

describe("Route loading skeletons", () => {
  it.each(LOADING_ROUTES)(
    "renders accessible status region without nested #main-content for $name",
    ({ Component }) => {
      const { container } = render(<Component />);

      expect(container.querySelector("main#main-content")).not.toBeInTheDocument();
      expect(container.querySelector("main")).not.toBeInTheDocument();

      const status = screen.getByRole("status");
      expect(status).toBeInTheDocument();
      expect(status).toHaveAttribute("aria-busy", "true");
      expect(status.getAttribute("aria-label")?.trim().length).toBeGreaterThan(
        0,
      );
      expect(status.textContent?.trim().length).toBeGreaterThan(0);
    },
  );
});
