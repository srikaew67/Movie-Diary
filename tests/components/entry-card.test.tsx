import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EntryCard } from "@/components/entry-card";
import type { DiaryEntry } from "@/lib/entries";

function makeEntry(overrides: Partial<DiaryEntry> = {}): DiaryEntry {
  return {
    id: "entry-123",
    movie_id: "movie-123",
    watched_on: "2026-12-04",
    watched_where: "Living Room",
    occasion: "Friday Movie Night",
    shared_note: "Warm tea and rainy weather.",
    blind_rating: false,
    created_by: "user-owner",
    created_at: "2026-12-04T20:00:00.000Z",
    updated_at: "2026-12-04T20:00:00.000Z",
    movie: {
      id: "movie-123",
      tmdb_id: 843,
      title: "In the Mood for Love",
      original_title: "花樣年華",
      year: 2000,
      runtime_min: 98,
      genres: ["Drama", "Romance"],
      overview: "Two neighbors form a quiet bond in 1962 Hong Kong.",
      poster_path: "/iYypPT4bhqXfq1b6EnmxvRt6b2Y.jpg",
      poster_storage_path: null,
      created_at: "2026-12-04T20:00:00.000Z",
    },
    myRating: {
      id: "rating-owner",
      entry_id: "entry-123",
      user_id: "user-owner",
      score: 9.0,
      note: "Unforgettable score and framing.",
      updated_at: "2026-12-04T21:00:00.000Z",
      profile: {
        id: "user-owner",
        display_name: "Owner",
        avatar_url: null,
        accent_color: "#C26B4A",
      },
      isHidden: false,
    },
    partnerRating: {
      id: "rating-partner",
      entry_id: "entry-123",
      user_id: "user-partner",
      score: 8.5,
      note: "Gorgeous colors.",
      updated_at: "2026-12-04T21:05:00.000Z",
      profile: {
        id: "user-partner",
        display_name: "Partner",
        avatar_url: null,
        accent_color: "#4A7C7C",
      },
      isHidden: false,
    },
    ratings: [],
    averageScore: 8.75,
    scoreDifference: 0.5,
    ...overrides,
  };
}

describe("EntryCard", () => {
  it("renders movie title, year, formatted watched date, badges, ratings, and link to /entries/[id]", () => {
    const entry = makeEntry();
    render(<EntryCard entry={entry} />);

    const link = screen.getByRole("link", {
      name: /in the mood for love/i,
    });
    expect(link).toHaveAttribute("href", "/entries/entry-123");

    expect(
      screen.getByRole("heading", { name: "In the Mood for Love" }),
    ).toBeInTheDocument();
    expect(screen.getByText("2000")).toBeInTheDocument();
    expect(screen.getByText("Dec 4, 2026")).toBeInTheDocument();
    expect(screen.getByText("Living Room")).toBeInTheDocument();
    expect(screen.getByText("Friday Movie Night")).toBeInTheDocument();

    expect(screen.getByText("Owner")).toBeInTheDocument();
    expect(screen.getByText("9.0")).toBeInTheDocument();
    expect(screen.getByText("Partner")).toBeInTheDocument();
    expect(screen.getByText("8.5")).toBeInTheDocument();

    const poster = screen.getByAltText("In the Mood for Love poster");
    expect(poster).toBeInTheDocument();
    expect(poster.getAttribute("src")).toContain(
      encodeURIComponent(
        "https://image.tmdb.org/t/p/w342/iYypPT4bhqXfq1b6EnmxvRt6b2Y.jpg",
      ),
    );
  });

  it("renders 0.0 score properly without treating zero as missing", () => {
    const entry = makeEntry({
      myRating: {
        id: "rating-owner",
        entry_id: "entry-123",
        user_id: "user-owner",
        score: 0,
        note: null,
        updated_at: "2026-12-04T21:00:00.000Z",
        profile: {
          id: "user-owner",
          display_name: "Owner",
          avatar_url: null,
          accent_color: "#C26B4A",
        },
        isHidden: false,
      },
      partnerRating: null,
    });

    render(<EntryCard entry={entry} />);

    expect(screen.getByText("0.0")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("renders blind-rating hidden indicator and never leaks hidden partner score", () => {
    const entry = makeEntry({
      blind_rating: true,
      myRating: null,
      partnerRating: {
        id: "rating-partner",
        entry_id: "entry-123",
        user_id: "user-partner",
        // Even if a caller accidentally left a score on a hidden rating, EntryCard must not reveal it
        score: 9.5,
        note: "Secret note",
        updated_at: "2026-12-04T21:05:00.000Z",
        profile: {
          id: "user-partner",
          display_name: "Partner",
          avatar_url: null,
          accent_color: "#4A7C7C",
        },
        isHidden: true,
      },
    });

    render(<EntryCard entry={entry} />);

    expect(screen.getByText(/hidden/i)).toBeInTheDocument();
    expect(screen.queryByText("9.5")).not.toBeInTheDocument();
    expect(screen.queryByText(/secret note/i)).not.toBeInTheDocument();
  });

  it("renders warm ticket-stub fallback when poster_path is missing", () => {
    const entry = makeEntry({
      movie: {
        ...makeEntry().movie,
        poster_path: null,
      },
    });

    render(<EntryCard entry={entry} />);

    expect(
      screen.queryByAltText("In the Mood for Love poster"),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("poster-fallback")).toBeInTheDocument();
  });

  it("renders signed poster URL when poster_path is null and posterSignedUrl is provided", () => {
    const entry = makeEntry({
      movie: {
        ...makeEntry().movie,
        poster_path: null,
        poster_storage_path: "user-1/posters/custom.jpg",
      },
      posterSignedUrl: "https://supabase.test/sign/custom.jpg?token=abc",
    });

    render(<EntryCard entry={entry} />);

    const poster = screen.getByAltText("In the Mood for Love poster");
    expect(poster).toHaveAttribute(
      "src",
      "https://supabase.test/sign/custom.jpg?token=abc",
    );
  });

  it("supports both grid and list view variants", () => {
    const entry = makeEntry();
    const { rerender } = render(<EntryCard entry={entry} view="grid" />);

    expect(screen.getByTestId("entry-card")).toHaveAttribute(
      "data-view",
      "grid",
    );

    rerender(<EntryCard entry={entry} view="list" />);
    expect(screen.getByTestId("entry-card")).toHaveAttribute(
      "data-view",
      "list",
    );
  });
});
