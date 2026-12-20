import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useEntryDiscard } from "@/components/entries/use-entry-discard";

const remove = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ storage: { from: () => ({ remove }) } }),
}));

it("blocks busy navigation and discards only never-submitted uploads", () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  const files = ["submitted", "draft"].map((storage_path) => ({
    storage_path,
    caption: "",
    previewUrl: "",
  }));
  const { result, rerender, unmount } = renderHook(
    (busy) => useEntryDiscard(true, busy, files),
    { initialProps: true },
  );
  result.current.markSubmitted([files[0]]);
  const preventDefault = vi.fn();
  result.current.onNavigate({ preventDefault });
  expect(preventDefault).toHaveBeenCalledOnce();
  expect(confirm).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
  rerender(false);
  expect(result.current.canLeave()).toBe(true);
  expect(remove).not.toHaveBeenCalled();
  unmount();
  expect(remove).toHaveBeenCalledWith(["draft"]);
  confirm.mockRestore();
});
