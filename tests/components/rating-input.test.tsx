import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { RatingInput } from "@/components/rating-input";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

describe("RatingInput", () => {
  it("associates the numeric input with its validation message", () => {
    render(
      <>
        <RatingInput value={null} onChange={vi.fn()} errorId="score-error" />
        <p id="score-error">Choose a score.</p>
      </>,
    );

    const input = screen.getByRole("spinbutton");
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription("Choose a score.");
  });

  it("increments and decrements by 0.5 step and displays X.X / 5", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<RatingInput value={4} onChange={onChange} />);

    expect(screen.getByText("4.0 / 5")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /increase|\+/i }));
    expect(onChange).toHaveBeenCalledWith(4.5);

    await user.click(screen.getByRole("button", { name: /decrease|-/i }));
    expect(onChange).toHaveBeenCalledWith(3.5);
  });

  it("respects RATING_MIN (0) and RATING_MAX (5) bounds", () => {
    const onChange = vi.fn();
    const { rerender } = render(<RatingInput value={0} onChange={onChange} />);

    expect(screen.getByText("0.0 / 5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /decrease|-/i })).toBeDisabled();

    rerender(<RatingInput value={5} onChange={onChange} />);
    expect(screen.getByText("5.0 / 5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /increase|\+/i })).toBeDisabled();
  });

  it("updates rating from direct numeric input", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<RatingInput value={3} onChange={onChange} />);

    const input = screen.getByRole("spinbutton");
    await user.clear(input);
    await user.type(input, "4.5");

    expect(onChange).toHaveBeenLastCalledWith(4.5);
  });

  it("supports null value and optional clearing when allowClear is true", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(
      <RatingInput value={null} onChange={onChange} allowClear />,
    );

    expect(screen.getByText("— / 5")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /increase|\+/i }));
    expect(onChange).toHaveBeenCalledWith(0.5);

    rerender(<RatingInput value={4.5} onChange={onChange} allowClear />);
    await user.click(screen.getByRole("button", { name: /clear/i }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("renders 5 stars starting at 0 and selects 0.5-star increments on click", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<RatingInput value={0} onChange={onChange} />);

    expect(screen.getByTestId("star-rating-group")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /rate 0\.0/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /rate 0\.5/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /rate 5\.0/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /rate 5\.5/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /rate 4\.5/i }));
    expect(onChange).toHaveBeenCalledWith(4.5);

    await user.click(screen.getByRole("button", { name: /rate 0\.0/i }));
    expect(onChange).toHaveBeenCalledWith(0);
  });
});
