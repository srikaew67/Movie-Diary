// @vitest-environment node

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import {
  ALLOWED_PHOTO_MIME_TYPES,
  DIARY_MEDIA_BUCKET,
  MAX_ENTRY_PHOTOS,
  MAX_PHOTO_SIZE_BYTES,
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
    for (const badType of ["image/svg+xml", "application/pdf", "text/plain", ""]) {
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
