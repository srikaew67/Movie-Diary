import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRefresh = vi.fn();
const mockRemoveFromWatchlistAction = vi.fn();
const mockAddToWatchlistAction = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock("@/app/(app)/watchlist/actions", () => ({
  removeFromWatchlistAction: (id: string) => mockRemoveFromWatchlistAction(id),
  addToWatchlistAction: (input: unknown) => mockAddToWatchlistAction(input),
}));

import { AddToWatchlistForm } from "@/app/(app)/watchlist/add-to-watchlist-form";
import { WatchlistCard } from "@/components/watchlist-card";
import type { WatchlistEntryView } from "@/lib/watchlist";

function makeWatchlistItem(
  overrides: Partial<WatchlistEntryView> = {},
): WatchlistEntryView {
  return {
    id: "77777777-7777-4777-8777-777777777777",
    movie_id: "44444444-4444-4444-8444-444444444444",
    added_by: "11111111-1111-4111-8111-111111111111",
    note: "Recommended for Friday pizza night",
    watched_entry_id: null,
    created_at: "2026-12-04T19:00:00.000Z",
    movie: {
      id: "44444444-4444-4444-8444-444444444444",
      tmdb_id: 666277,
      title: "Past Lives",
      original_title: "Past Lives",
      year: 2023,
      runtime_min: 106,
      genres: ["Drama", "Romance"],
      overview: "Two childhood sweethearts reunite in New York.",
      poster_path: "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
      poster_storage_path: null,
      created_at: "2026-12-04T19:00:00.000Z",
    },
    addedByProfile: {
      id: "11111111-1111-4111-8111-111111111111",
      display_name: "Partner",
      avatar_url: null,
      accent_color: "#4A7C7C",
    },
    ...overrides,
  };
}

describe("WatchlistCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRemoveFromWatchlistAction.mockResolvedValue({ error: null });
  });

  it("renders movie details, note, added_by badge with accent color, and Mark as watched link", () => {
    const item = makeWatchlistItem();
    render(<WatchlistCard item={item} />);

    expect(
      screen.getByRole("heading", { name: "Past Lives" }),
    ).toBeInTheDocument();
    expect(screen.getByText("2023")).toBeInTheDocument();
    expect(screen.getByText("Drama")).toBeInTheDocument();
    expect(screen.getByText("Romance")).toBeInTheDocument();
    expect(
      screen.getByText("Recommended for Friday pizza night"),
    ).toBeInTheDocument();
    expect(screen.getByText(/added by partner/i)).toBeInTheDocument();

    const poster = screen.getByAltText("Past Lives poster");
    expect(poster).toBeInTheDocument();
    expect(poster).toHaveAttribute(
      "src",
      "https://image.tmdb.org/t/p/w342/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
    );

    const markAsWatchedLink = screen.getByRole("link", {
      name: /mark as watched/i,
    });
    expect(markAsWatchedLink).toHaveAttribute(
      "href",
      "/entries/new?movieId=44444444-4444-4444-8444-444444444444&watchlistId=77777777-7777-4777-8777-777777777777",
    );

    const itemWithTmdbRating = makeWatchlistItem({
      movie: {
        ...makeWatchlistItem().movie,
        imdb_id: "tt13238346",
        tmdb_rating: 7.8,
      },
    });
    render(<WatchlistCard item={itemWithTmdbRating} />);
    expect(screen.getByTestId("tmdb-rating-badge")).toHaveTextContent("7.8");
  });

  it("opens Explore details with the watchlist link and restores focus on Escape", async () => {
    const user = userEvent.setup();
    const item = makeWatchlistItem();
    const fetchDetails = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json({ runtime: "1h 46m", date: "2023-06-02" }),
      );
    try {
      render(<WatchlistCard item={item} />);
      const trigger = screen.getByRole("button", {
        name: "Details for Past Lives",
      });
      await user.click(trigger);
      const dialog = within(screen.getByRole("dialog", { name: "Past Lives" }));
      expect(await dialog.findByText("Jun 2, 2023")).toBeVisible();
      expect(dialog.getByText("1h 46m")).toBeVisible();
      expect(
        dialog.getByRole("link", { name: /mark as watched/i }),
      ).toHaveAttribute(
        "href",
        `/entries/new?movieId=${item.movie_id}&watchlistId=${item.id}`,
      );
      await user.keyboard("{Escape}");
      await waitFor(() => expect(trigger).toHaveFocus());
      expect(mockRemoveFromWatchlistAction).not.toHaveBeenCalled();
    } finally {
      fetchDetails.mockRestore();
    }
  });

  it("shows manual titles without requesting TMDB", async () => {
    const item = makeWatchlistItem();
    item.movie.tmdb_id = null;
    const fetchDetails = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({}));
    try {
      render(<WatchlistCard item={item} />);
      await userEvent.click(
        screen.getByRole("button", { name: "Details for Past Lives" }),
      );
      expect(screen.getByRole("dialog")).toHaveTextContent("106 min");
      expect(fetchDetails).not.toHaveBeenCalled();
    } finally {
      fetchDetails.mockRestore();
    }
  });

  it("renders fallback poster when poster_path is missing", () => {
    const item = makeWatchlistItem({
      movie: {
        ...makeWatchlistItem().movie,
        poster_path: null,
      },
    });
    render(<WatchlistCard item={item} />);

    expect(screen.getByTestId("watchlist-poster-fallback")).toBeInTheDocument();
    expect(screen.queryByAltText("Past Lives poster")).not.toBeInTheDocument();
  });

  it("removes and refreshes only after confirmation", async () => {
    const user = userEvent.setup();
    const item = makeWatchlistItem();
    render(<WatchlistCard item={item} />);

    await user.click(screen.getByRole("button", { name: /remove/i }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Past Lives");
    await user.click(screen.getByRole("button", { name: /cancel/i }));
    expect(mockRemoveFromWatchlistAction).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /remove/i }));
    await user.click(
      screen.getByRole("button", { name: /remove from watchlist/i }),
    );

    await waitFor(() => {
      expect(mockRemoveFromWatchlistAction).toHaveBeenCalledWith(item.id);
    });
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("surfaces error message if removing fails", async () => {
    mockRemoveFromWatchlistAction.mockResolvedValue({
      error: "Could not remove item.",
    });
    const user = userEvent.setup();
    const item = makeWatchlistItem();
    render(<WatchlistCard item={item} />);

    await user.click(screen.getByRole("button", { name: /remove/i }));
    await user.click(
      screen.getByRole("button", { name: /remove from watchlist/i }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not remove item.",
    );
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});

describe("AddToWatchlistForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAddToWatchlistAction.mockResolvedValue({
      error: null,
      watchlistId: "77777777-7777-4777-8777-777777777777",
      alreadyExists: false,
    });
  });

  it("searches TMDB, selects movie, and submits note to addToWatchlistAction", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        results: [
          {
            tmdbId: 666277,
            title: "Past Lives",
            originalTitle: "Past Lives",
            year: 2023,
            genres: ["Drama", "Romance"],
            runtimeMin: 106,
            overview: "Childhood sweethearts reunite.",
            posterPath: "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<AddToWatchlistForm />);

    await user.type(screen.getByLabelText(/search tmdb movies/i), "Past Lives");
    await user.click(screen.getByRole("button", { name: /^search$/i }));

    const resultBtn = await screen.findByRole("button", {
      name: /past lives/i,
    });
    await user.click(resultBtn);

    await user.type(
      screen.getByLabelText(/why watch this/i),
      "Friday movie night pick",
    );
    await user.click(screen.getByRole("button", { name: /add to watchlist/i }));

    await waitFor(() => {
      expect(mockAddToWatchlistAction).toHaveBeenCalledWith({
        tmdbMovie: expect.objectContaining({
          tmdbId: 666277,
          title: "Past Lives",
        }),
        manualMovie: null,
        note: "Friday movie night pick",
      });
    });
    expect(mockRefresh).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("falls back to manual entry when /api/tmdb/search returns 503", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({
        error: "TMDB unavailable",
        fallbackToManual: true,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<AddToWatchlistForm />);

    await user.type(
      screen.getByLabelText(/search tmdb movies/i),
      "Local Indie Film",
    );
    await user.click(screen.getByRole("button", { name: /^search$/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/unavailable/i);
    expect(screen.getByLabelText(/movie title/i)).toHaveValue(
      "Local Indie Film",
    );

    await user.type(screen.getByLabelText(/release year/i), "2025");
    await user.click(screen.getByRole("button", { name: /add to watchlist/i }));

    await waitFor(() => {
      expect(mockAddToWatchlistAction).toHaveBeenCalledWith({
        tmdbMovie: null,
        manualMovie: {
          title: "Local Indie Film",
          year: 2025,
          genres: null,
        },
        note: "",
      });
    });
    vi.unstubAllGlobals();
  });
});
