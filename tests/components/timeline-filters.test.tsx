import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPush = vi.fn();
const mockUseSearchParams = vi.fn(() => new URLSearchParams());

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockUseSearchParams(),
}));

import { TimelineFilters } from "@/components/timeline-filters";
import { TimelineList } from "@/components/timeline-list";

describe("TimelineFilters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSearchParams.mockReturnValue(new URLSearchParams());
  });

  it("renders search input and filter controls with accessible labels", () => {
    render(
      <TimelineFilters
        availableYears={[2026, 2025]}
        availableGenres={["Drama", "Romance", "Sci-Fi"]}
      />,
    );

    expect(screen.getByLabelText(/search movies/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/watched year/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/genre/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/min score/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/max score/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/who rated higher/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /filters/i })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /clear filters/i }),
    ).not.toBeInTheDocument();
  });

  it("updates URL query params on search submit, preserves view, and resets page", async () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams("view=list&page=3"));
    const user = userEvent.setup();

    render(
      <TimelineFilters
        availableYears={[2026, 2025]}
        availableGenres={["Drama", "Sci-Fi"]}
      />,
    );

    const searchInput = screen.getByLabelText(/search movies/i);
    await user.type(searchInput, "Past Lives{enter}");

    expect(mockPush).toHaveBeenCalledTimes(1);
    const pushedUrl = mockPush.mock.calls[0]?.[0] as string;
    const pushedParams = new URLSearchParams(pushedUrl.split("?")[1] ?? "");
    expect(pushedParams.get("q")).toBe("Past Lives");
    expect(pushedParams.get("view")).toBe("list");
    expect(pushedParams.has("page")).toBe(false);
  });

  it("updates year, genre, minScore, maxScore, and higherBy query params while preserving view and resetting page", async () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams("view=list&page=4"));
    const user = userEvent.setup();

    render(
      <TimelineFilters
        availableYears={[2026, 2025]}
        availableGenres={["Drama", "Sci-Fi"]}
      />,
    );

    await user.selectOptions(screen.getByLabelText(/watched year/i), "2026");
    expect(mockPush).toHaveBeenLastCalledWith("/?view=list&year=2026");

    await user.selectOptions(screen.getByLabelText(/genre/i), "Sci-Fi");
    expect(mockPush).toHaveBeenLastCalledWith("/?view=list&genre=Sci-Fi");

    await user.selectOptions(
      screen.getByLabelText(/who rated higher/i),
      "partner",
    );
    expect(mockPush).toHaveBeenLastCalledWith("/?view=list&higherBy=partner");

    const minScoreInput = screen.getByLabelText(/min score/i);
    fireEvent.change(minScoreInput, { target: { value: "3.5" } });
    fireEvent.blur(minScoreInput);

    await waitFor(() => {
      expect(mockPush).toHaveBeenLastCalledWith("/?view=list&minScore=3.5");
    });

    const maxScoreInput = screen.getByLabelText(/max score/i);
    fireEvent.change(maxScoreInput, { target: { value: "4.5" } });
    fireEvent.blur(maxScoreInput);

    await waitFor(() => {
      expect(mockPush).toHaveBeenLastCalledWith("/?view=list&maxScore=4.5");
    });
  });

  it("shows Clear filters button when filters are active and clears all filters while preserving view", async () => {
    mockUseSearchParams.mockReturnValue(
      new URLSearchParams(
        "view=list&page=2&q=mood&year=2026&genre=Drama&minScore=3&maxScore=5&higherBy=me",
      ),
    );
    const user = userEvent.setup();

    render(
      <TimelineFilters
        availableYears={[2026, 2025]}
        availableGenres={["Drama", "Sci-Fi"]}
      />,
    );

    const clearBtn = screen.getByRole("button", { name: /clear filters/i });
    await user.click(clearBtn);

    expect(mockPush).toHaveBeenCalledWith("/?view=list");
  });

  it("triggers debounced minScore and search updates immediately after clicking Clear filters when those fields were already empty", async () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams("genre=Drama"));
    const user = userEvent.setup();

    render(
      <TimelineFilters
        availableYears={[2026, 2025]}
        availableGenres={["Drama", "Sci-Fi"]}
      />,
    );

    await user.click(screen.getByRole("button", { name: /clear filters/i }));
    expect(mockPush).toHaveBeenLastCalledWith("/");

    const minScoreInput = screen.getByLabelText(/min score/i);
    await user.type(minScoreInput, "4");

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/?genre=Drama&minScore=4");
    });

    const searchInput = screen.getByLabelText(/search movies/i);
    await user.type(searchInput, "Dune");

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/?genre=Drama&q=Dune");
    });
  });

  it("does not schedule spurious stale debounce updates after Clear filters when q and minScore were non-empty, and still debounces subsequent input", async () => {
    mockUseSearchParams.mockReturnValue(
      new URLSearchParams("q=dune&genre=Drama&minScore=3"),
    );
    const user = userEvent.setup();

    render(
      <TimelineFilters
        availableYears={[2026, 2025]}
        availableGenres={["Drama", "Sci-Fi"]}
      />,
    );

    await user.click(screen.getByRole("button", { name: /clear filters/i }));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenLastCalledWith("/");

    // Simulate slow navigation where searchParams stays stale past the 200ms debounce window
    await new Promise((resolve) => setTimeout(resolve, 260));
    expect(mockPush).toHaveBeenCalledTimes(1);

    // Typing a new score afterward must still trigger a debounced update
    const minScoreInput = screen.getByLabelText(/min score/i);
    await user.type(minScoreInput, "4");

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledTimes(2);
      expect(mockPush).toHaveBeenLastCalledWith(
        "/?q=dune&genre=Drama&minScore=4",
      );
    });
  });

  it("opens mobile filter Sheet when Filters button is clicked", async () => {
    const user = userEvent.setup();

    render(
      <TimelineFilters
        availableYears={[2026, 2025]}
        availableGenres={["Drama", "Sci-Fi"]}
      />,
    );

    await user.click(screen.getByRole("button", { name: /filters/i }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText(/genre/i)).toBeInTheDocument();
  });

  it("renders filtered empty state in TimelineList when hasActiveFilters is true and entries is empty", () => {
    mockUseSearchParams.mockReturnValue(
      new URLSearchParams("view=list&q=nonexistent"),
    );

    render(
      <TimelineList
        entries={[]}
        page={1}
        totalPages={0}
        totalCount={0}
        view="list"
        hasActiveFilters={true}
      />,
    );

    expect(
      screen.getByRole("heading", { name: /no matching movies found/i }),
    ).toBeInTheDocument();
    const showAllLink = screen.getByRole("link", { name: /show all movies/i });
    expect(showAllLink).toHaveAttribute("href", "/?view=list");
  });
});
