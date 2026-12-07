// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();
const mockRevalidatePath = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

import { updateAccountNameAction } from "@/app/(app)/settings/actions";

function createSupabaseMock({
  user = { id: "user-1", email: "owner@moviediary.test" } as {
    id: string;
    email?: string | null;
  } | null,
  updateResult = {
    data: { username: "TNK" },
    error: null,
  } as {
    data: { username: string | null } | null;
    error: { code?: string; message: string } | null;
  },
} = {}) {
  const maybeSingle = vi.fn().mockResolvedValue(updateResult);
  const select = vi.fn(() => ({ maybeSingle }));
  const ilike = vi.fn(() => ({ select }));
  const update = vi.fn(() => ({ ilike }));
  const from = vi.fn(() => ({ update }));

  mockCreateClient.mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user },
        error: null,
      }),
    },
    from,
  });

  return { from, update, ilike, select, maybeSingle };
}

describe("updateAccountNameAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests", async () => {
    createSupabaseMock({ user: null });

    const result = await updateAccountNameAction({ username: "TNK" });

    expect(result).toEqual({
      error: "You must be signed in.",
      success: false,
    });
  });

  it("validates account name characters and length before hitting the database", async () => {
    const mocks = createSupabaseMock();

    for (const invalid of ["", "   ", "a", "bad space", "bad@name", "a".repeat(41)]) {
      const result = await updateAccountNameAction({ username: invalid });
      expect(result.success, `expected failure for ${invalid}`).toBe(false);
      expect(result.error).toBeTruthy();
    }

    expect(mocks.from).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("trims and updates allowed_users.username scoped strictly to the signed-in user's email", async () => {
    const mocks = createSupabaseMock({
      updateResult: {
        data: { username: "tnk_cinema.2" },
        error: null,
      },
    });

    const result = await updateAccountNameAction({
      username: "  tnk_cinema.2  ",
    });

    expect(mocks.from).toHaveBeenCalledWith("allowed_users");
    expect(mocks.update).toHaveBeenCalledWith({ username: "tnk_cinema.2" });
    expect(mocks.ilike).toHaveBeenCalledWith("email", "owner@moviediary.test");
    expect(result).toEqual({
      error: null,
      success: true,
      username: "tnk_cinema.2",
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/settings");
  });

  it("returns a clear error when the account name is already taken (Postgres 23505)", async () => {
    createSupabaseMock({
      updateResult: {
        data: null,
        error: {
          code: "23505",
          message: "duplicate key value violates unique constraint",
        },
      },
    });

    const result = await updateAccountNameAction({ username: "partner" });

    expect(result).toEqual({
      error: "This account name is already taken.",
      success: false,
    });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("returns an error when the signed-in email has no matching allowed_users row", async () => {
    createSupabaseMock({
      updateResult: {
        data: null,
        error: null,
      },
    });

    const result = await updateAccountNameAction({ username: "tnk" });

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });
});
