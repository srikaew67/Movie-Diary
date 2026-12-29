// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { cacheStores, mockCreateAdminClient, mockUnstableCache } = vi.hoisted(
  () => {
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
      mockUnstableCache: unstableCacheMock,
    };
  },
);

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

import {
  ALLOWED_PHOTO_MIME_TYPES,
  DIARY_MEDIA_BUCKET,
  MAX_ENTRY_PHOTOS,
  MAX_PHOTO_SIZE_BYTES,
  SIGNED_URL_CACHE_TTL_SECONDS,
  SIGNED_URL_EXPIRY_SECONDS,
  buildDiaryStoragePath,
  getSignedMediaUrls,
  isSafeDiaryStoragePath,
  validatePhotoBatch,
} from "@/lib/storage";
import type { Database } from "@/types/database";

function makeMockFile(
  overrides: Partial<{ name: string; type: string; size: number }> = {},
) {
  return {
    name: overrides.name ?? "memory.jpg",
    type: overrides.type ?? "image/jpeg",
    size: overrides.size ?? 1024,
  };
}

describe("storage constants", () => {
  it("defines expected bucket, limits, expiry, and MIME allowlist", () => {
    expect(DIARY_MEDIA_BUCKET).toBe("diary-media");
    expect(MAX_ENTRY_PHOTOS).toBe(5);
    expect(MAX_PHOTO_SIZE_BYTES).toBe(10 * 1024 * 1024);
    expect(SIGNED_URL_EXPIRY_SECONDS).toBe(3600);
    expect(ALLOWED_PHOTO_MIME_TYPES).toEqual([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "image/heic",
      "image/heif",
    ]);
    expect(ALLOWED_PHOTO_MIME_TYPES).not.toContain("image/svg+xml");
  });
});

describe("validatePhotoBatch", () => {
  it("accepts up to MAX_ENTRY_PHOTOS valid images across allowed MIME types", () => {
    const files = [
      makeMockFile({ name: "1.jpg", type: "image/jpeg", size: 512 }),
      makeMockFile({ name: "2.png", type: "image/png", size: 2048 }),
      makeMockFile({ name: "3.webp", type: "image/webp", size: 4096 }),
      makeMockFile({ name: "4.gif", type: "image/gif", size: 8192 }),
      makeMockFile({
        name: "5.heic",
        type: "image/heic",
        size: MAX_PHOTO_SIZE_BYTES,
      }),
    ];

    const result = validatePhotoBatch(files);
    expect(result).toEqual({ valid: true, files });
  });

  it("rejects batches exceeding MAX_ENTRY_PHOTOS (5)", () => {
    const files = Array.from({ length: 6 }, (_, index) =>
      makeMockFile({ name: `photo-${index}.jpg` }),
    );

    const result = validatePhotoBatch(files);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.error).toMatch(/5/);
    }
  });

  it("enforces existingCount so existingCount + files.length <= MAX_ENTRY_PHOTOS", () => {
    const twoFiles = [makeMockFile(), makeMockFile()];
    const threeFiles = [makeMockFile(), makeMockFile(), makeMockFile()];

    expect(validatePhotoBatch(twoFiles, 3).valid).toBe(true);

    const overflow = validatePhotoBatch(threeFiles, 3);
    expect(overflow.valid).toBe(false);
    if (!overflow.valid) {
      expect(overflow.error).toMatch(/5/);
    }
  });

  it("supports custom maxFiles limit such as poster mode (maxFiles = 1)", () => {
    const oneFile = [makeMockFile({ name: "poster.png", type: "image/png" })];
    const twoFiles = [makeMockFile(), makeMockFile()];

    expect(validatePhotoBatch(oneFile, 0, 1).valid).toBe(true);
    expect(validatePhotoBatch(twoFiles, 0, 1).valid).toBe(false);
    expect(validatePhotoBatch(oneFile, 1, 1).valid).toBe(false);
  });

  it("rejects disallowed MIME types including image/svg+xml and application/pdf", () => {
    for (const badType of [
      "image/svg+xml",
      "application/pdf",
      "text/plain",
      "",
    ]) {
      const result = validatePhotoBatch([
        makeMockFile({ name: "bad.file", type: badType }),
      ]);
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error).toMatch(/image|format|type|supported/i);
      }
    }
  });

  it("accepts mobile camera/gallery files with image/jpg or empty MIME when image extension is valid", () => {
    const mobileFiles = [
      makeMockFile({ name: "camera.JPG", type: "" }),
      makeMockFile({ name: "iphone.HEIC", type: "" }),
      makeMockFile({ name: "android.jpg", type: "image/jpg" }),
      makeMockFile({ name: "android-pjpeg.jpg", type: "image/pjpeg" }),
      makeMockFile({ name: "param.jpg", type: "image/jpeg; charset=binary" }),
    ];

    expect(validatePhotoBatch(mobileFiles)).toEqual({
      valid: true,
      files: mobileFiles,
    });
  });

  it("rejects empty files (size <= 0)", () => {
    const zeroByte = validatePhotoBatch([
      makeMockFile({ name: "empty.jpg", size: 0 }),
    ]);
    expect(zeroByte.valid).toBe(false);
    if (!zeroByte.valid) {
      expect(zeroByte.error).toMatch(/empty/i);
    }
  });

  it("rejects files exceeding MAX_PHOTO_SIZE_BYTES (10 MiB)", () => {
    const oversized = validatePhotoBatch([
      makeMockFile({
        name: "huge.jpg",
        size: MAX_PHOTO_SIZE_BYTES + 1,
      }),
    ]);
    expect(oversized.valid).toBe(false);
    if (!oversized.valid) {
      expect(oversized.error).toMatch(/10/);
    }
  });
});

describe("buildDiaryStoragePath and isSafeDiaryStoragePath", () => {
  it("builds safe, collision-free relative paths for entry and poster scopes", () => {
    const p1 = buildDiaryStoragePath("entry", "user-123", "image/jpeg");
    const p2 = buildDiaryStoragePath("entry", "user-123", "image/jpeg");
    const poster = buildDiaryStoragePath("poster", "user-123", "image/png");

    expect(p1).not.toBe(p2);
    expect(p1).toMatch(/^user-123\/entries\/[0-9a-f-]+\.jpg$/);
    expect(poster).toMatch(/^user-123\/posters\/[0-9a-f-]+\.png$/);
    expect(isSafeDiaryStoragePath(p1)).toBe(true);
    expect(isSafeDiaryStoragePath(poster)).toBe(true);
  });

  it("sanitizes path traversal attempts in userId and rejects unsupported MIME types", () => {
    const sanitized = buildDiaryStoragePath(
      "entry",
      "../../evil/user",
      "image/webp",
    );
    expect(sanitized).not.toContain("..");
    expect(sanitized.startsWith("/")).toBe(false);
    expect(isSafeDiaryStoragePath(sanitized)).toBe(true);

    expect(() =>
      buildDiaryStoragePath("entry", "user-123", "image/svg+xml"),
    ).toThrow();
  });

  it("falls back to crypto.getRandomValues when crypto.randomUUID is unavailable (e.g. HTTP LAN dev)", () => {
    const originalCrypto = globalThis.crypto;
    vi.stubGlobal("crypto", {
      getRandomValues: (arr: Uint8Array) => originalCrypto.getRandomValues(arr),
    });

    try {
      const path = buildDiaryStoragePath("entry", "user-1", "image/jpeg");
      expect(path).toMatch(
        /^user-1\/entries\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/,
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("validates safe relative image paths and rejects traversal, URLs, and SVGs", () => {
    expect(isSafeDiaryStoragePath("posters/parasite.jpg")).toBe(true);
    expect(isSafeDiaryStoragePath("user-1/entries/photo.heic")).toBe(true);

    expect(isSafeDiaryStoragePath("")).toBe(false);
    expect(isSafeDiaryStoragePath("/abs/path.jpg")).toBe(false);
    expect(isSafeDiaryStoragePath("../secret.jpg")).toBe(false);
    expect(isSafeDiaryStoragePath("user-1/../secret.jpg")).toBe(false);
    expect(isSafeDiaryStoragePath("https://example.com/poster.jpg")).toBe(
      false,
    );
    expect(isSafeDiaryStoragePath("user-1/entries/payload.svg")).toBe(false);
    expect(isSafeDiaryStoragePath("user-1/entries/script.html")).toBe(false);
  });
});

describe("getSignedMediaUrls", () => {
  it("returns {} for empty path array without calling storage API", async () => {
    const from = vi.fn();
    const client = {
      storage: { from },
    } as unknown as SupabaseClient<Database>;

    const result = await getSignedMediaUrls([], client);
    expect(result).toEqual({});
    expect(from).not.toHaveBeenCalled();
  });

  it("signs deduplicated safe paths via createSignedUrls(paths, 3600) and never calls getPublicUrl", async () => {
    const createSignedUrls = vi.fn().mockResolvedValue({
      data: [
        {
          path: "user-1/entries/a.jpg",
          signedUrl: "https://supabase.test/sign/a.jpg?token=1",
          error: null,
        },
        {
          path: "user-1/posters/b.png",
          signedUrl: "https://supabase.test/sign/b.png?token=2",
          error: null,
        },
      ],
      error: null,
    });
    const getPublicUrl = vi.fn();
    const from = vi.fn(() => ({
      createSignedUrls,
      getPublicUrl,
    }));
    const client = {
      storage: { from },
    } as unknown as SupabaseClient<Database>;

    const result = await getSignedMediaUrls(
      [
        "user-1/entries/a.jpg",
        "user-1/entries/a.jpg",
        "user-1/posters/b.png",
        "../ignored.jpg",
      ],
      client,
    );

    expect(from).toHaveBeenCalledWith(DIARY_MEDIA_BUCKET);
    expect(createSignedUrls).toHaveBeenCalledWith(
      ["user-1/entries/a.jpg", "user-1/posters/b.png"],
      SIGNED_URL_EXPIRY_SECONDS,
    );
    expect(getPublicUrl).not.toHaveBeenCalled();
    expect(result).toEqual({
      "user-1/entries/a.jpg": "https://supabase.test/sign/a.jpg?token=1",
      "user-1/posters/b.png": "https://supabase.test/sign/b.png?token=2",
    });
  });

  it("handles partial or failed signed URL responses gracefully", async () => {
    const createSignedUrls = vi.fn().mockResolvedValue({
      data: [
        {
          path: "user-1/entries/ok.jpg",
          signedUrl: "https://supabase.test/sign/ok.jpg",
          error: null,
        },
        {
          path: "user-1/entries/missing.jpg",
          signedUrl: "",
          error: "Object not found",
        },
      ],
      error: null,
    });
    const client = {
      storage: {
        from: vi.fn(() => ({ createSignedUrls })),
      },
    } as unknown as SupabaseClient<Database>;

    const result = await getSignedMediaUrls(
      ["user-1/entries/ok.jpg", "user-1/entries/missing.jpg"],
      client,
    );

    expect(result).toEqual({
      "user-1/entries/ok.jpg": "https://supabase.test/sign/ok.jpg",
    });
  });
});

describe("getSignedMediaUrls with useServerCache", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const store of cacheStores) {
      store.clear();
    }
  });

  it("exports SIGNED_URL_CACHE_TTL_SECONDS as 1800 (half of SIGNED_URL_EXPIRY_SECONDS)", () => {
    expect(SIGNED_URL_CACHE_TTL_SECONDS).toBe(1800);
    expect(SIGNED_URL_CACHE_TTL_SECONDS).toBe(SIGNED_URL_EXPIRY_SECONDS / 2);
  });

  it("signs a normalized batch in one Storage request and reuses it when paths are reordered", async () => {
    const adminCreateSignedUrls = vi.fn(async (paths: string[]) => ({
      data: paths.map((path) => ({
        path,
        signedUrl: `https://supabase.test/admin-sign/${path}?token=cached`,
        error: null,
      })),
      error: null,
    }));
    const adminGetPublicUrl = vi.fn();
    const adminFrom = vi.fn(() => ({
      createSignedUrls: adminCreateSignedUrls,
      getPublicUrl: adminGetPublicUrl,
    }));
    mockCreateAdminClient.mockReturnValue({
      storage: { from: adminFrom },
    });

    const userCreateSignedUrls = vi.fn();
    const client = {
      storage: {
        from: vi.fn(() => ({ createSignedUrls: userCreateSignedUrls })),
      },
    } as unknown as SupabaseClient<Database>;

    const first = await getSignedMediaUrls(
      [
        "user-1/posters/b.png",
        "../secret.jpg",
        "https://evil.example/x.jpg",
        "user-1/entries/a.jpg",
        "user-1/entries/a.jpg",
      ],
      client,
      { useServerCache: true },
    );

    expect(first).toEqual({
      "user-1/entries/a.jpg":
        "https://supabase.test/admin-sign/user-1/entries/a.jpg?token=cached",
      "user-1/posters/b.png":
        "https://supabase.test/admin-sign/user-1/posters/b.png?token=cached",
    });
    expect(adminFrom).toHaveBeenCalledWith(DIARY_MEDIA_BUCKET);
    expect(adminCreateSignedUrls.mock.calls).toEqual([
      [
        ["user-1/entries/a.jpg", "user-1/posters/b.png"],
        SIGNED_URL_EXPIRY_SECONDS,
      ],
    ]);
    expect(adminGetPublicUrl).not.toHaveBeenCalled();
    expect(userCreateSignedUrls).not.toHaveBeenCalled();

    // Repeated call with identical paths reuses cached URLs without re-calling createSignedUrls
    const second = await getSignedMediaUrls(
      ["user-1/posters/b.png", "user-1/entries/a.jpg"],
      client,
      { useServerCache: true },
    );

    expect(second).toEqual(first);
    expect(adminCreateSignedUrls).toHaveBeenCalledTimes(1);
  });

  it("returns a usable avatar URL on the first request after the cached URL expires", async () => {
    const path = "user-1/avatars/me.webp";
    const cachedUrl = "https://supabase.test/sign/me.webp?token=old";
    const freshUrl = "https://supabase.test/sign/me.webp?token=new";
    const signedAvatar = (signedUrl: string) => ({
      storage: {
        from: () => ({
          createSignedUrls: async () => ({
            data: [{ path, signedUrl, error: null }],
            error: null,
          }),
        }),
      },
    });
    mockCreateAdminClient.mockReturnValue(signedAvatar(cachedUrl));
    const client = signedAvatar(
      freshUrl,
    ) as unknown as SupabaseClient<Database>;
    const options = { useServerCache: true };
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);

    try {
      await expect(
        getSignedMediaUrls([path], client, options),
      ).resolves.toEqual({
        [path]: cachedUrl,
      });

      clock.mockReturnValue(now + SIGNED_URL_EXPIRY_SECONDS * 1000);
      await expect(
        getSignedMediaUrls([path], client, options),
      ).resolves.toEqual({
        [path]: freshUrl,
      });
    } finally {
      clock.mockRestore();
    }
  });

  it("falls back cleanly to client.storage.from(DIARY_MEDIA_BUCKET).createSignedUrls when createAdminClient() returns null", async () => {
    mockCreateAdminClient.mockReturnValue(null);

    const userCreateSignedUrls = vi.fn().mockResolvedValue({
      data: [
        {
          path: "user-1/avatars/me.webp",
          signedUrl: "https://supabase.test/user-sign/me.webp",
          error: null,
        },
      ],
      error: null,
    });
    const userGetPublicUrl = vi.fn();
    const userFrom = vi.fn(() => ({
      createSignedUrls: userCreateSignedUrls,
      getPublicUrl: userGetPublicUrl,
    }));
    const client = {
      storage: { from: userFrom },
    } as unknown as SupabaseClient<Database>;

    const result = await getSignedMediaUrls(
      ["user-1/avatars/me.webp", "../bad.jpg"],
      client,
      { useServerCache: true },
    );

    expect(userFrom).toHaveBeenCalledWith(DIARY_MEDIA_BUCKET);
    expect(userCreateSignedUrls).toHaveBeenCalledWith(
      ["user-1/avatars/me.webp"],
      SIGNED_URL_EXPIRY_SECONDS,
    );
    expect(userGetPublicUrl).not.toHaveBeenCalled();
    expect(result).toEqual({
      "user-1/avatars/me.webp": "https://supabase.test/user-sign/me.webp",
    });
  });

  it("does not cache transient admin signing errors or missing signedUrl values", async () => {
    const adminCreateSignedUrls = vi
      .fn()
      .mockResolvedValueOnce({
        data: null,
        error: { message: "transient storage error" },
      })
      .mockResolvedValueOnce({
        data: [
          {
            path: "user-1/entries/retry.jpg",
            signedUrl: "",
            error: "empty",
          },
        ],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [
          {
            path: "user-1/entries/retry.jpg",
            signedUrl: "https://supabase.test/admin-sign/retry.jpg",
            error: null,
          },
        ],
        error: null,
      });

    mockCreateAdminClient.mockReturnValue({
      storage: {
        from: vi.fn(() => ({ createSignedUrls: adminCreateSignedUrls })),
      },
    });

    const client = {
      storage: { from: vi.fn() },
    } as unknown as SupabaseClient<Database>;

    const firstAttempt = await getSignedMediaUrls(
      ["user-1/entries/retry.jpg"],
      client,
      { useServerCache: true },
    );
    expect(firstAttempt).toEqual({});

    const secondAttempt = await getSignedMediaUrls(
      ["user-1/entries/retry.jpg"],
      client,
      { useServerCache: true },
    );
    expect(secondAttempt).toEqual({});

    const thirdAttempt = await getSignedMediaUrls(
      ["user-1/entries/retry.jpg"],
      client,
      { useServerCache: true },
    );
    expect(thirdAttempt).toEqual({
      "user-1/entries/retry.jpg": "https://supabase.test/admin-sign/retry.jpg",
    });
    expect(adminCreateSignedUrls).toHaveBeenCalledTimes(3);
  });

  it("returns successful URLs from an incomplete batch and retries missing paths on the next call", async () => {
    const firstPath = "user-1/entries/first.jpg";
    const missingPath = "user-1/entries/missing.jpg";
    const signedFirst = {
      path: firstPath,
      signedUrl: "https://supabase.test/first",
    };
    const signedSecond = {
      path: missingPath,
      signedUrl: "https://supabase.test/second",
    };
    const createSignedUrls = vi
      .fn()
      .mockResolvedValueOnce({
        data: [signedFirst, { path: missingPath, error: "not found" }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [signedFirst, signedSecond],
        error: null,
      });
    mockCreateAdminClient.mockReturnValue({
      storage: { from: () => ({ createSignedUrls }) },
    });

    const paths = [firstPath, missingPath];
    const options = { useServerCache: true };

    await expect(
      getSignedMediaUrls(paths, undefined, options),
    ).resolves.toEqual({
      [firstPath]: signedFirst.signedUrl,
    });
    await expect(
      getSignedMediaUrls(paths, undefined, options),
    ).resolves.toEqual({
      [firstPath]: signedFirst.signedUrl,
      [missingPath]: signedSecond.signedUrl,
    });
    expect(createSignedUrls).toHaveBeenCalledTimes(2);
  });

  it("re-signs via fallback client when a cached signed URL batch has expired", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-29T00:00:00Z"));
      const path = "user-1/avatars/expiring.webp";

      const adminCreateSignedUrls = vi.fn().mockResolvedValue({
        data: [{ path, signedUrl: "https://supabase.test/admin-v1" }],
        error: null,
      });
      mockCreateAdminClient.mockReturnValue({
        storage: { from: () => ({ createSignedUrls: adminCreateSignedUrls }) },
      });

      const fallbackCreateSignedUrls = vi.fn().mockResolvedValue({
        data: [{ path, signedUrl: "https://supabase.test/fallback-v2" }],
        error: null,
      });
      const fallbackClient = {
        storage: {
          from: () => ({ createSignedUrls: fallbackCreateSignedUrls }),
        },
      } as unknown as SupabaseClient<Database>;

      const first = await getSignedMediaUrls([path], fallbackClient, {
        useServerCache: true,
      });
      expect(first).toEqual({ [path]: "https://supabase.test/admin-v1" });
      expect(adminCreateSignedUrls).toHaveBeenCalledTimes(1);
      expect(fallbackCreateSignedUrls).toHaveBeenCalledTimes(0);

      // Advance past SIGNED_URL_EXPIRY_SECONDS so cached.expiresAt <= Date.now()
      vi.advanceTimersByTime((SIGNED_URL_EXPIRY_SECONDS + 1) * 1000);

      const second = await getSignedMediaUrls([path], fallbackClient, {
        useServerCache: true,
      });
      expect(second).toEqual({ [path]: "https://supabase.test/fallback-v2" });
      expect(fallbackCreateSignedUrls).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
