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
  it("increments and decrements by 0.5 step and displays X.X / 10", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<RatingInput value={8} onChange={onChange} />);

    expect(screen.getByText("8.0 / 10")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /increase|\+/i }));
    expect(onChange).toHaveBeenCalledWith(8.5);

    await user.click(screen.getByRole("button", { name: /decrease|-/i }));
    expect(onChange).toHaveBeenCalledWith(7.5);
  });

  it("respects RATING_MIN (0) and RATING_MAX (10) bounds", () => {
    const onChange = vi.fn();
    const { rerender } = render(<RatingInput value={0} onChange={onChange} />);

    expect(screen.getByText("0.0 / 10")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /decrease|-/i })).toBeDisabled();

    rerender(<RatingInput value={10} onChange={onChange} />);
    expect(screen.getByText("10.0 / 10")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /increase|\+/i })).toBeDisabled();
  });

  it("updates rating from direct numeric input", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<RatingInput value={7} onChange={onChange} />);

    const input = screen.getByRole("spinbutton");
    await user.clear(input);
    await user.type(input, "9.5");

    expect(onChange).toHaveBeenLastCalledWith(9.5);
  });

  it("supports null value and optional clearing when allowClear is true", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(
      <RatingInput value={null} onChange={onChange} allowClear />,
    );

    expect(screen.getByText("— / 10")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /increase|\+/i }));
    expect(onChange).toHaveBeenCalledWith(0.5);

    rerender(<RatingInput value={8.5} onChange={onChange} allowClear />);
    await user.click(screen.getByRole("button", { name: /clear/i }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
