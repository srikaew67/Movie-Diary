// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateClient = vi.fn();
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

import { signInAction, signOutAction } from "@/app/login/actions";

function createFormData(email: string, password: string): FormData {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  return formData;
}

describe("login server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates email with Zod before calling Supabase", async () => {
    const result = await signInAction(
      { error: null },
      createFormData("not-an-email", "MovieDiary-Test-2026!"),
    );

    expect(result.error).toBeTruthy();
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("validates non-empty password with Zod before calling Supabase", async () => {
    const result = await signInAction(
      { error: null },
      createFormData("owner@moviediary.test", ""),
    );

    expect(result.error).toBeTruthy();
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("returns an error when signInWithPassword rejects credentials", async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Invalid login credentials" },
    });
    const signOut = vi.fn();

    mockCreateClient.mockResolvedValue({
      auth: { signInWithPassword, signOut },
    });

    const result = await signInAction(
      { error: null },
      createFormData("owner@moviediary.test", "wrong-password"),
    );

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "owner@moviediary.test",
      password: "wrong-password",
    });
    expect(result.error).toMatch(/invalid/i);
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("signs out and returns an error if signed-in user is not in allowed_users", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const limit = vi.fn(() => ({ maybeSingle }));
    const select = vi.fn(() => ({ limit }));
    const from = vi.fn(() => ({ select }));
    const signInWithPassword = vi.fn().mockResolvedValue({
      data: {
        user: { id: "stranger-1", email: "stranger@moviediary.test" },
        session: {},
      },
      error: null,
    });
    const signOut = vi.fn().mockResolvedValue({ error: null });

    mockCreateClient.mockResolvedValue({
      auth: { signInWithPassword, signOut },
      from,
    });

    const result = await signInAction(
      { error: null },
      createFormData("stranger@moviediary.test", "MovieDiary-Test-2026!"),
    );

    expect(from).toHaveBeenCalledWith("allowed_users");
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(result.error).toMatch(/not authorized|allowed/i);
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("redirects to / when credentials are valid and user is in allowed_users", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { email: "owner@moviediary.test" },
      error: null,
    });
    const limit = vi.fn(() => ({ maybeSingle }));
    const select = vi.fn(() => ({ limit }));
    const from = vi.fn(() => ({ select }));
    const signInWithPassword = vi.fn().mockResolvedValue({
      data: {
        user: { id: "owner-1", email: "owner@moviediary.test" },
        session: {},
      },
      error: null,
    });
    const signOut = vi.fn();

    mockCreateClient.mockResolvedValue({
      auth: { signInWithPassword, signOut },
      from,
    });

    await expect(
      signInAction(
        { error: null },
        createFormData("Owner@moviediary.test", "MovieDiary-Test-2026!"),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/");

    expect(signOut).not.toHaveBeenCalled();
    expect(mockRedirect).toHaveBeenCalledWith("/");
  });

  it("signOutAction signs out and redirects to /login", async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    mockCreateClient.mockResolvedValue({
      auth: { signOut },
    });

    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT:/login");

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });
});
