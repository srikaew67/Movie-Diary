import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { createEntryAction } from "@/app/(app)/entries/actions";
import { NewEntryForm } from "@/app/(app)/entries/new/new-entry-form";

vi.mock("@/app/(app)/entries/actions", () => ({
  createEntryAction: vi.fn(),
}));

const saveEntry = vi.mocked(createEntryAction);

beforeEach(() => saveEntry.mockReset());

async function fillEntry() {
  const user = userEvent.setup();
  render(<NewEntryForm initialWatchedOn="2026-12-16" />);
  await user.click(screen.getByRole("button", { name: /enter manually/i }));
  await user.type(screen.getByLabelText(/movie title/i), "Arrival");
  return { user, submit: screen.getByRole("button", { name: "Save entry" }) };
}

it("shows the atomic watchlist error without a partial-success link and allows retry", async () => {
  saveEntry.mockResolvedValue({
    error:
      "Watchlist item is missing, does not match this movie, or is already linked.",
  });
  const { user, submit } = await fillEntry();
  await user.click(submit);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Watchlist item is missing, does not match this movie, or is already linked.",
  );
  expect(
    screen.queryByRole("link", { name: "View saved entry" }),
  ).not.toBeInTheDocument();
  await waitFor(() => expect(submit).toBeEnabled());
});

it("allows another submit when the entry was not saved", async () => {
  saveEntry.mockResolvedValue({ error: "Failed to save" });
  const { user, submit } = await fillEntry();
  await user.click(submit);

  expect(await screen.findByRole("alert")).toHaveTextContent("Failed to save");
  await waitFor(() => expect(submit).toBeEnabled());
  await user.click(submit);

  await waitFor(() => expect(saveEntry).toHaveBeenCalledTimes(2));
});

it("orders movie, rating, date and memories and focuses an invalid field", async () => {
  const { user, submit } = await fillEntry();
  const fields = [
    /movie title/i,
    /your score numeric/i,
    /watched on/i,
    /shared memory/i,
  ].map((label) => screen.getByLabelText(label));
  for (const [index, field] of fields.slice(1).entries()) {
    expect(
      fields[index].compareDocumentPosition(field) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  }
  await user.clear(fields[0]);
  await user.click(submit);
  expect(fields[0]).toHaveFocus();
  expect(fields[0]).toHaveAccessibleDescription(/enter a movie title/i);
  await user.type(fields[0], "Arrival");
  await user.type(screen.getByLabelText(/your personal note/i), "Great");
  await user.click(submit);
  expect(fields[1]).toHaveFocus();
  expect(fields[1]).toHaveAccessibleDescription(/rating/i);
  expect(saveEntry).not.toHaveBeenCalled();
});
