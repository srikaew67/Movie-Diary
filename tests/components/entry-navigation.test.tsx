import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  BackToDiaryLink,
  DIARY_RETURN_STORAGE_KEY,
  EntryLink,
} from "@/components/entry-navigation";

describe("entry-navigation", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("links directly to /entries/[id] and saves active diary filters on click", () => {
    window.history.replaceState(
      null,
      "",
      "/?page=2&genre=Drama&view=list&entry=old",
    );

    render(<EntryLink id="abc">In the Mood for Love</EntryLink>);

    const link = screen.getByRole("link", { name: "In the Mood for Love" });
    expect(link).toHaveAttribute("href", "/entries/abc");
    expect(link).not.toHaveAttribute("aria-haspopup", "dialog");

    fireEvent.click(link);

    expect(window.sessionStorage.getItem(DIARY_RETURN_STORAGE_KEY)).toBe(
      "/?page=2&genre=Drama",
    );
  });

  it("restores saved filtered diary URL in BackToDiaryLink", () => {
    window.sessionStorage.setItem(
      DIARY_RETURN_STORAGE_KEY,
      "/?year=2025&genre=Drama&page=2",
    );

    render(<BackToDiaryLink />);

    expect(screen.getByRole("link", { name: /back to diary/i })).toHaveAttribute(
      "href",
      "/?year=2025&genre=Drama&page=2",
    );
  });

  it("falls back safely to / when saved diary URL is empty or unsafe", () => {
    const { rerender } = render(<BackToDiaryLink />);
    expect(screen.getByRole("link", { name: /back to diary/i })).toHaveAttribute(
      "href",
      "/",
    );

    for (const unsafeValue of ["https://evil.com", "//evil.com", "/settings"]) {
      window.sessionStorage.setItem(DIARY_RETURN_STORAGE_KEY, unsafeValue);
      rerender(<BackToDiaryLink key={unsafeValue} />);
      expect(
        screen.getByRole("link", { name: /back to diary/i }),
      ).toHaveAttribute("href", "/");
    }
  });
});
