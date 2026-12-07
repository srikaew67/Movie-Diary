import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ExploreLoading from "@/app/(app)/explore/loading";
import WatchlistLoading from "@/app/(app)/watchlist/loading";
import StatsLoading from "@/app/(app)/stats/loading";
import SettingsLoading from "@/app/(app)/settings/loading";
import RecapLoading from "@/app/(app)/recap/[year]/loading";
import NewEntryLoading from "@/app/(app)/entries/new/loading";

const LOADING_ROUTES = [
  { name: "explore", Component: ExploreLoading },
  { name: "watchlist", Component: WatchlistLoading },
  { name: "stats", Component: StatsLoading },
  { name: "settings", Component: SettingsLoading },
  { name: "recap/[year]", Component: RecapLoading },
  { name: "entries/new", Component: NewEntryLoading },
];

describe("Route loading skeletons", () => {
  it.each(LOADING_ROUTES)(
    "renders accessible #main-content and status region for $name",
    ({ Component }) => {
      const { container } = render(<Component />);

      const main = container.querySelector("main#main-content");
      expect(main).toBeInTheDocument();
      expect(main).toHaveAttribute("aria-busy", "true");
      expect(main).toHaveAttribute("tabindex", "-1");

      const status = screen.getByRole("status");
      expect(status).toBeInTheDocument();
      expect(status.textContent?.trim().length).toBeGreaterThan(0);
    },
  );
});
