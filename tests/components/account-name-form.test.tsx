import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUpdateAccountNameAction = vi.fn();
const mockRefresh = vi.fn();

vi.mock("@/app/(app)/settings/actions", () => ({
  updateAccountNameAction: (input: unknown) => mockUpdateAccountNameAction(input),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
    push: vi.fn(),
  }),
}));

import { AccountNameForm } from "@/app/(app)/settings/account-name-form";
import { PROFILE_UPDATED_EVENT } from "@/components/profile-menu-toggle";

describe("AccountNameForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays current account name and email with login hint", () => {
    render(
      <AccountNameForm initialUsername="TNK" userEmail="srikaew@gmail.com" />,
    );

    expect(screen.getByText("srikaew@gmail.com")).toBeInTheDocument();
    const input = screen.getByLabelText(/account name/i);
    expect(input).toHaveValue("TNK");
    expect(screen.getByText(/sign in/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /save account name/i }),
    ).toBeDisabled();
  });

  it("validates invalid account name locally without submitting", async () => {
    render(
      <AccountNameForm initialUsername="TNK" userEmail="srikaew@gmail.com" />,
    );

    const input = screen.getByLabelText(/account name/i);
    fireEvent.change(input, { target: { value: "bad space" } });
    fireEvent.click(screen.getByRole("button", { name: /save account name/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /2–40 characters/i,
    );
    expect(mockUpdateAccountNameAction).not.toHaveBeenCalled();
  });

  it("saves edited account name, refreshes router, and dispatches profile update event", async () => {
    mockUpdateAccountNameAction.mockResolvedValue({
      error: null,
      success: true,
      username: "tnk_cinema",
    });

    const eventListener = vi.fn();
    window.addEventListener(PROFILE_UPDATED_EVENT, eventListener);

    render(
      <AccountNameForm initialUsername="TNK" userEmail="srikaew@gmail.com" />,
    );

    const input = screen.getByLabelText(/account name/i);
    fireEvent.change(input, { target: { value: "  tnk_cinema  " } });
    fireEvent.click(screen.getByRole("button", { name: /save account name/i }));

    await waitFor(() => {
      expect(mockUpdateAccountNameAction).toHaveBeenCalledWith({
        username: "tnk_cinema",
      });
    });

    expect(await screen.findByText(/account name updated/i)).toBeInTheDocument();
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(eventListener).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("button", { name: /save account name/i }),
    ).toBeDisabled();

    window.removeEventListener(PROFILE_UPDATED_EVENT, eventListener);
  });

  it("displays server validation error when account name is already taken", async () => {
    mockUpdateAccountNameAction.mockResolvedValue({
      error: "This account name is already taken.",
      success: false,
    });

    render(
      <AccountNameForm initialUsername="TNK" userEmail="srikaew@gmail.com" />,
    );

    const input = screen.getByLabelText(/account name/i);
    fireEvent.change(input, { target: { value: "partner" } });
    fireEvent.click(screen.getByRole("button", { name: /save account name/i }));

    expect(
      await screen.findByText("This account name is already taken."),
    ).toBeInTheDocument();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
