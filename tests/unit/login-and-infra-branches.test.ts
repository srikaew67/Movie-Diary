// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockCreateClient,
  mockCreateAdminClient,
  mockHeaders,
  mockRedirect,
  mockRevalidatePath,
} = vi.hoisted(() => ({
  mockCreateClient: vi.fn(),
  mockCreateAdminClient: vi.fn(),
  mockHeaders: vi.fn(),
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockRevalidatePath: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => mockCreateAdminClient(),
}));

vi.mock("next/headers", () => ({
  headers: () => mockHeaders(),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

import {
  requestPasswordResetAction,
  signOutAction,
} from "@/app/(auth)/login/actions";
import { removeDiaryMediaObjects } from "@/lib/storage";
import { invokeOptionalRpc, isPlainRecord } from "@/lib/supabase/rpc";
import type { Database } from "@/types/database";

function makeFormData(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    fd.set(k, v);
  }
  return fd;
}

describe("login actions & origin resolution branches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.NEXT_PUBLIC_SITE_URL;
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  });

  it("signs out and redirects to /login", async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    mockCreateClient.mockResolvedValue({ auth: { signOut } });

    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("resolves origins across env, Origin header, forwarded host/proto, and localhost fallback", async () => {
    mockCreateAdminClient.mockReturnValue(null);
    const resetPasswordForEmail = vi.fn().mockResolvedValue({ error: null });
    mockCreateClient.mockResolvedValue({
      auth: { resetPasswordForEmail },
    });

    // 1. Valid NEXT_PUBLIC_SITE_URL
    process.env.NEXT_PUBLIC_SITE_URL = "https://diary.example.com/app";
    mockHeaders.mockResolvedValue(new Headers());
    expect(
      await requestPasswordResetAction(
        { error: null, sent: false },
        makeFormData({ email: "owner@example.com" }),
      ),
    ).toEqual({ error: null, sent: true });
    expect(resetPasswordForEmail).toHaveBeenLastCalledWith("owner@example.com", {
      redirectTo: "https://diary.example.com/auth/callback?next=/reset-password",
    });

    // 2. Malformed env -> valid https Origin header
    process.env.NEXT_PUBLIC_SITE_URL = "not a url";
    mockHeaders.mockResolvedValue(
      new Headers({ origin: "https://origin.example.com" }),
    );
    await requestPasswordResetAction(
      { error: null, sent: false },
      makeFormData({ identifier: "owner@example.com" }),
    );
    expect(resetPasswordForEmail).toHaveBeenLastCalledWith("owner@example.com", {
      redirectTo:
        "https://origin.example.com/auth/callback?next=/reset-password",
    });

    // 3. Invalid Origin -> x-forwarded-host + remote https default
    mockHeaders.mockResolvedValue(
      new Headers({
        origin: "ftp://bad.example.com",
        "x-forwarded-host": "prod.example.com, proxy",
      }),
    );
    await requestPasswordResetAction(
      { error: null, sent: false },
      makeFormData({ identifier: "owner@example.com" }),
    );
    expect(resetPasswordForEmail).toHaveBeenLastCalledWith("owner@example.com", {
      redirectTo: "https://prod.example.com/auth/callback?next=/reset-password",
    });

    // 4. Malformed Origin -> localhost host defaults to http
    mockHeaders.mockResolvedValue(
      new Headers({
        origin: "://broken",
        host: "127.0.0.1:3000",
      }),
    );
    await requestPasswordResetAction(
      { error: null, sent: false },
      makeFormData({ identifier: "owner@example.com" }),
    );
    expect(resetPasswordForEmail).toHaveBeenLastCalledWith("owner@example.com", {
      redirectTo: "http://127.0.0.1:3000/auth/callback?next=/reset-password",
    });

    // 5. Explicit x-forwarded-proto
    mockHeaders.mockResolvedValue(
      new Headers({
        host: "localhost:3000",
        "x-forwarded-proto": "https",
      }),
    );
    await requestPasswordResetAction(
      { error: null, sent: false },
      makeFormData({ identifier: "owner@example.com" }),
    );
    expect(resetPasswordForEmail).toHaveBeenLastCalledWith("owner@example.com", {
      redirectTo: "https://localhost:3000/auth/callback?next=/reset-password",
    });

    // 6. Empty headers -> localhost:3000 fallback + Supabase reset error
    mockHeaders.mockResolvedValue(new Headers());
    resetPasswordForEmail.mockResolvedValueOnce({
      error: { message: "rate limit" },
    });
    const failed = await requestPasswordResetAction(
      { error: null, sent: false },
      makeFormData({ identifier: "owner@example.com" }),
    );
    expect(failed.sent).toBe(false);
    expect(failed.error).toMatch(/could not send/i);
  });

  it("handles invalid identifier, missing admin for username, and unknown allowlisted email", async () => {
    const empty = await requestPasswordResetAction(
      { error: null, sent: false },
      makeFormData({ identifier: "" }),
    );
    expect(empty.sent).toBe(false);
    expect(empty.error).toBeTruthy();

    mockCreateAdminClient.mockReturnValue(null);
    const noAdminUsername = await requestPasswordResetAction(
      { error: null, sent: false },
      makeFormData({ identifier: "tonkhao" }),
    );
    expect(noAdminUsername.sent).toBe(false);
    expect(noAdminUsername.error).toMatch(/not configured/i);

    mockCreateAdminClient.mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          ilike: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      })),
    });
    const unknownEmail = await requestPasswordResetAction(
      { error: null, sent: false },
      makeFormData({ identifier: "stranger@example.com" }),
    );
    expect(unknownEmail).toEqual({ error: null, sent: true });
    expect(mockCreateClient).not.toHaveBeenCalled();
  });
});

describe("storage removal and RPC helper branches", () => {
  it("filters unsafe/empty paths and handles removeDiaryMediaObjects errors", async () => {
    const remove = vi.fn().mockResolvedValue({ error: null });
    const client = {
      storage: { from: vi.fn(() => ({ remove })) },
    } as unknown as SupabaseClient<Database>;

    await removeDiaryMediaObjects(["", "../bad.jpg"], client);
    expect(remove).not.toHaveBeenCalled();

    await removeDiaryMediaObjects(
      ["user/a.jpg", "user/a.jpg", "../bad.jpg"],
      client,
    );
    expect(remove).toHaveBeenCalledExactlyOnceWith(["user/a.jpg"]);
  });

  it("handles invokeOptionalRpc missing, error, ok, and isPlainRecord checks", async () => {
    expect(isPlainRecord(null)).toBe(false);
    expect(isPlainRecord([])).toBe(false);
    expect(isPlainRecord({ a: 1 })).toBe(true);

    const makeRpcClient = (
      response: { data: unknown; error: { code?: string; message: string } | null },
    ) =>
      ({
        rpc: vi.fn().mockResolvedValue(response),
      }) as unknown as SupabaseClient<Database>;

    expect(
      await invokeOptionalRpc(
        makeRpcClient({
          data: null,
          error: { code: "PGRST202", message: "function not found" },
        }),
        "get_timeline_page_data",
        {},
      ),
    ).toEqual({ status: "unavailable" });

    expect(
      await invokeOptionalRpc(
        makeRpcClient({
          data: null,
          error: { code: "42883", message: "does not exist" },
        }),
        "get_timeline_page_data",
        {},
      ),
    ).toEqual({ status: "unavailable" });

    expect(
      await invokeOptionalRpc(
        makeRpcClient({
          data: null,
          error: { code: "XX000", message: "boom" },
        }),
        "get_timeline_page_data",
        {},
      ),
    ).toEqual({ status: "error", message: "boom" });

    expect(
      await invokeOptionalRpc(
        makeRpcClient({ data: { ok: true }, error: null }),
        "get_timeline_page_data",
        {},
      ),
    ).toEqual({ status: "ok", data: { ok: true } });
  });
});
