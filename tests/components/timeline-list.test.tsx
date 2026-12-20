import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mockUseSearchParams = vi.fn(() => new URLSearchParams("q=mood"));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => mockUseSearchParams(),
}));

import { TimelineList } from "@/components/timeline-list";
import type { DiaryEntry } from "@/lib/entries";

function makeEntry(id: string, title: string, watchedOn: string): DiaryEntry {
  return {
    id,
    movie_id: `movie-${id}`,
    watched_on: watchedOn,
    watched_where: null,
    occasion: null,
    shared_note: null,
    blind_rating: false,
    created_by: "user-owner",
    created_at: `${watchedOn}T20:00:00.000Z`,
    updated_at: `${watchedOn}T20:00:00.000Z`,
    movie: {
      id: `movie-${id}`,
      tmdb_id: null,
      title,
      original_title: null,
      year: 2024,
      runtime_min: 110,
      genres: ["Drama"],
      overview: null,
      poster_path: null,
      poster_storage_path: null,
      created_at: `${watchedOn}T20:00:00.000Z`,
    },
    myRating: null,
    partnerRating: null,
    ratings: [],
    averageScore: null,
    scoreDifference: null,
  };
}

describe("TimelineList", () => {
  it("groups entries by Month/Year using timezone-safe calendar parsing", () => {
    const entries = [
      makeEntry("e1", "December First Film", "2026-12-01"),
      makeEntry("e2", "December Mid Film", "2026-12-15"),
      makeEntry("e3", "November Last Film", "2026-11-30"),
    ];

    render(
      <TimelineList
        entries={entries}
        page={1}
        totalPages={1}
        totalCount={3}
        view="grid"
      />,
    );

    const decemberHeading = screen.getByRole("heading", {
      name: "December 2026",
    });
    const novemberHeading = screen.getByRole("heading", {
      name: "November 2026",
    });
    expect(decemberHeading).toBeInTheDocument();
    expect(novemberHeading).toBeInTheDocument();

    const decemberSection = decemberHeading.closest("section");
    const novemberSection = novemberHeading.closest("section");
    expect(decemberSection).not.toBeNull();
    expect(novemberSection).not.toBeNull();

    expect(
      within(decemberSection!).getByRole("heading", {
        name: "December First Film",
      }),
    ).toBeInTheDocument();
    expect(
      within(decemberSection!).getByRole("heading", {
        name: "December Mid Film",
      }),
    ).toBeInTheDocument();
    expect(
      within(novemberSection!).getByRole("heading", {
        name: "November Last Film",
      }),
    ).toBeInTheDocument();
  });

  it("renders view toggle links preserving existing searchParams and updating ?view=", () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams("q=mood&page=2"));
    const entries = [makeEntry("e1", "Past Lives", "2026-12-04")];

    render(
      <TimelineList
        entries={entries}
        page={2}
        totalPages={3}
        totalCount={45}
        view="grid"
      />,
    );

    const card = screen.getByTestId("entry-card");
    expect(card).toHaveAttribute("id", "entry-e1");
    expect(card).toHaveAttribute("href", "/entries/e1?timeline=q%3Dmood%26page%3D2");
    const gridLink = screen.getByRole("link", { name: /grid view/i });
    const listLink = screen.getByRole("link", { name: /list view/i });

    expect(gridLink).toHaveAttribute("aria-current", "true");
    expect(listLink).not.toHaveAttribute("aria-current", "true");
    expect(listLink.getAttribute("href")).toContain("q=mood");
    expect(listLink.getAttribute("href")).toContain("view=list");
  });

  it("toggles between grid and list immediately via shallow URL update without server navigation", () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams("q=mood&page=2"));
    const replaceStateSpy = vi.spyOn(window.history, "replaceState");
    const entries = [makeEntry("e1", "Past Lives", "2026-12-04")];

    try {
      const { container } = render(
        <TimelineList
          entries={entries}
          page={2}
          totalPages={3}
          totalCount={45}
          view="grid"
        />,
      );

      expect(
        container.querySelector(".grid.grid-cols-2.gap-4"),
      ).not.toBeNull();

      const listLink = screen.getByRole("link", { name: /list view/i });
      fireEvent.click(listLink);
      expect(screen.getByTestId("entry-card")).toHaveAttribute(
        "href",
        "/entries/e1?timeline=q%3Dmood%26page%3D2%26view%3Dlist",
      );

      expect(listLink).toHaveAttribute("aria-current", "true");
      expect(
        screen.getByRole("link", { name: /grid view/i }),
      ).not.toHaveAttribute("aria-current", "true");
      expect(container.querySelector(".grid.grid-cols-2.gap-4")).toBeNull();
      expect(container.querySelector(".flex.flex-col.gap-3")).not.toBeNull();
      expect(replaceStateSpy).toHaveBeenCalledWith(
        window.history.state,
        "",
        "/?q=mood&page=2&view=list",
      );
      expect(
        screen.getByRole("link", { name: /next/i }).getAttribute("href"),
      ).toContain("view=list");
    } finally {
      replaceStateSpy.mockRestore();
    }
  });

  it("renders pagination controls when totalPages > 1 and preserves view param", () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams("view=list&page=2"));
    const entries = [makeEntry("e1", "Past Lives", "2026-12-04")];

    render(
      <TimelineList
        entries={entries}
        page={2}
        totalPages={3}
        totalCount={45}
        view="list"
      />,
    );

    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();

    const prevLink = screen.getByRole("link", { name: /previous/i });
    const nextLink = screen.getByRole("link", { name: /next/i });

    expect(prevLink.getAttribute("href")).toContain("page=1");
    expect(prevLink.getAttribute("href")).toContain("view=list");
    expect(nextLink.getAttribute("href")).toContain("page=3");
    expect(nextLink.getAttribute("href")).toContain("view=list");
  });

  it("renders warm empty state with CTA to /entries/new when there are 0 entries", () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams());

    render(
      <TimelineList
        entries={[]}
        page={1}
        totalPages={0}
        totalCount={0}
        view="grid"
      />,
    );

    expect(screen.getByText(/no movies logged yet/i)).toBeInTheDocument();
    const cta = screen.getByRole("link", { name: /save your first memory/i });
    expect(cta).toHaveAttribute("href", "/entries/new");
  });
});
