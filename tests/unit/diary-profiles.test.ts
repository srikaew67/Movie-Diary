// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  cacheStores,
  mockCreateAdminClient,
  mockGetRequestSupabaseClient,
  mockUnstableCache,
} = vi.hoisted(() => {
  const stores: Array<Map<string, unknown>> = [];
  const unstableCacheMock = vi.fn(
    (
      fn: (...args: unknown[]) => Promise<unknown>,
      keyParts?: string[],
      options?: { tags?: string[]; revalidate?: number | false },
    ) => {
      void keyParts;
      void options;
      const store = new Map<string, unknown>();
      stores.push(store);
      return async (...args: unknown[]) => {
        const key = JSON.stringify(args);
        if (store.has(key)) {
          return store.get(key);
        }
        const value = await fn(...args);
        store.set(key, value);
        return value;
      };
    },
  );
  return {
    cacheStores: stores,
    mockCreateAdminClient: vi.fn(),
    mockGetRequestSupabaseClient: vi.fn(),
    mockUnstableCache: unstableCacheMock,
  };
});

vi.mock("next/cache", () => ({
  unstable_cache: (
    fn: (...args: unknown[]) => Promise<unknown>,
    keyParts?: string[],
    options?: { tags?: string[]; revalidate?: number | false },
  ) => mockUnstableCache(fn, keyParts, options),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => mockCreateAdminClient(),
}));

vi.mock("@/lib/supabase/request-context", () => ({
  getRequestSupabaseClient: () => mockGetRequestSupabaseClient(),
}));

import { getDiaryProfiles } from "@/lib/entries/profiles";
import { SIGNED_URL_EXPIRY_SECONDS } from "@/lib/storage";
import type { Database } from "@/types/database";

const PROFILE_ROW = {
  id: "11111111-1111-4111-8111-111111111111",
  display_name: "Tonkhao",
  avatar_url: "avatars/tonkhao.webp",
  accent_color: "#a84b2f",
};

describe("getDiaryProfiles caching & signed avatar freshness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cacheStores.forEach((store) => store.clear());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("caches raw profile rows across requests while re-signing expired avatar URLs via storage.ts", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-29T00:00:00Z"));

    let signCounter = 0;
    const order = vi.fn().mockResolvedValue({
      data: [PROFILE_ROW],
      error: null,
    });
    const select = vi.fn(() => ({ order }));
    const from = vi.fn(() => ({ select }));
    const createSignedUrls = vi.fn(async (paths: string[]) => {
      signCounter += 1;
      return {
        data: paths.map((path) => ({
          path,
          signedUrl: `https://signed.example.com/${path}?v=${signCounter}`,
          error: null,
        })),
        error: null,
      };
    });

    const adminClient = {
      from,
      storage: { from: vi.fn(() => ({ createSignedUrls })) },
    } as unknown as SupabaseClient<Database>;

    const requestClient = {
      from,
      storage: { from: vi.fn(() => ({ createSignedUrls })) },
    } as unknown as SupabaseClient<Database>;

    mockCreateAdminClient.mockReturnValue(adminClient);
    mockGetRequestSupabaseClient.mockResolvedValue(requestClient);

    const first = await getDiaryProfiles(undefined, { useServerCache: true });
    expect(first).toEqual([
      {
        ...PROFILE_ROW,
        avatarSignedUrl: "https://signed.example.com/avatars/tonkhao.webp?v=1",
      },
    ]);
    expect(order).toHaveBeenCalledTimes(1);
    expect(createSignedUrls).toHaveBeenCalledTimes(1);

    // Within TTL: both raw profile rows and signed URL come from cache
    const second = await getDiaryProfiles(undefined, { useServerCache: true });
    expect(second[0]?.avatarSignedUrl).toBe(
      "https://signed.example.com/avatars/tonkhao.webp?v=1",
    );
    expect(order).toHaveBeenCalledTimes(1);
    expect(createSignedUrls).toHaveBeenCalledTimes(1);

    // Advance past signed URL expiry (1 hour + 1 second):
    // Raw profile rows remain cached, but storage.ts detects expiry and re-signs!
    vi.advanceTimersByTime((SIGNED_URL_EXPIRY_SECONDS + 1) * 1000);

    const third = await getDiaryProfiles(undefined, { useServerCache: true });
    expect(third[0]?.avatarSignedUrl).toBe(
      "https://signed.example.com/avatars/tonkhao.webp?v=2",
    );
    expect(order).toHaveBeenCalledTimes(1);
    expect(createSignedUrls).toHaveBeenCalledTimes(2);
  });

  it("falls back to request-scoped client when cross-request admin cache is unavailable or throws", async () => {
    mockCreateAdminClient.mockReturnValue(null);

    const order = vi.fn().mockResolvedValue({
      data: [{ ...PROFILE_ROW, avatar_url: null }],
      error: null,
    });
    const requestClient = {
      from: vi.fn(() => ({ select: vi.fn(() => ({ order })) })),
    } as unknown as SupabaseClient<Database>;
    mockGetRequestSupabaseClient.mockResolvedValue(requestClient);

    const result = await getDiaryProfiles(undefined, { useServerCache: true });
    expect(result).toEqual([{ ...PROFILE_ROW, avatar_url: null }]);
    expect(order).toHaveBeenCalledTimes(1);
  });

  it("uses the explicit client directly without touching the cross-request cache", async () => {
    const order = vi.fn().mockResolvedValue({
      data: [{ ...PROFILE_ROW, avatar_url: null }],
      error: null,
    });
    const explicitClient = {
      from: vi.fn(() => ({ select: vi.fn(() => ({ order })) })),
    } as unknown as SupabaseClient<Database>;

    const result = await getDiaryProfiles(explicitClient);
    expect(result).toEqual([{ ...PROFILE_ROW, avatar_url: null }]);
    expect(mockCreateAdminClient).not.toHaveBeenCalled();
  });

  it("handles Supabase query errors and signing errors gracefully", async () => {
    const errorOrder = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "db error" },
    });
    const errorClient = {
      from: vi.fn(() => ({ select: vi.fn(() => ({ order: errorOrder })) })),
    } as unknown as SupabaseClient<Database>;
    expect(await getDiaryProfiles(errorClient)).toEqual([]);

    const throwingClient = {
      from: vi.fn(() => {
        throw new Error("network crash");
      }),
    } as unknown as SupabaseClient<Database>;
    expect(await getDiaryProfiles(throwingClient)).toEqual([]);

    const signFailOrder = vi.fn().mockResolvedValue({
      data: [PROFILE_ROW],
      error: null,
    });
    const signFailClient = {
      from: vi.fn(() => ({ select: vi.fn(() => ({ order: signFailOrder })) })),
      storage: {
        from: vi.fn(() => ({
          createSignedUrls: vi.fn().mockRejectedValue(new Error("sign fail")),
        })),
      },
    } as unknown as SupabaseClient<Database>;
    const signedFallback = await getDiaryProfiles(signFailClient);
    expect(signedFallback).toEqual([PROFILE_ROW]);
  });
});
