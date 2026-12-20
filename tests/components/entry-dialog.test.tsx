import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { EntryDialogProvider, EntryLink } from "@/components/entry-dialog";

const router = { push: vi.fn(), back: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next/link", () => ({
  default: ({
    onNavigate,
    children,
    href,
  }: React.ComponentProps<typeof import("next/link").default>) => (
    <a href={String(href)} onClick={(event) => onNavigate?.(event)}>
      {children}
    </a>
  ),
}));

it("opens over the filtered timeline and restores the originating card on Escape", () => {
  window.history.replaceState(null, "", "/?page=2&view=list");
  const timeline = (detail: React.ReactNode) => (
    <EntryDialogProvider detail={detail}>
      <EntryLink id="abc">Film</EntryLink>
    </EntryDialogProvider>
  );
  const { rerender } = render(timeline(null));
  const card = screen.getByRole("link");
  card.focus();
  fireEvent.click(card);
  expect(router.push).toHaveBeenCalledWith("/?page=2&entry=abc", {
    scroll: false,
  });
  rerender(timeline(<p>Our review</p>));
  expect(
    screen.getByRole("dialog", { name: "Memory details" }),
  ).toHaveTextContent("Our review");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(router.back).toHaveBeenCalledOnce();
  rerender(timeline(null));
  expect(screen.queryByRole("dialog")).toBeNull();
  window.history.replaceState(null, "", "/");
});
