export const DIARY_MEDIA_BUCKET = "diary-media";
export const MAX_ENTRY_PHOTOS = 5;
export const MAX_PHOTO_SIZE_BYTES = 10 * 1024 * 1024;
export const SIGNED_URL_EXPIRY_SECONDS = 3600;

export const ALLOWED_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
] as const;

export type AllowedPhotoMimeType = (typeof ALLOWED_PHOTO_MIME_TYPES)[number];

const MIME_TO_EXTENSION: Record<AllowedPhotoMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
};

const EXTENSION_TO_MIME: Record<string, AllowedPhotoMimeType> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
};

const ALLOWED_EXTENSION_PATTERN = /\.(jpe?g|png|webp|gif|heic|heif)$/i;
const SAFE_SEGMENT_PATTERN = /^[a-zA-Z0-9_.-]+$/;

export interface PhotoFileLike {
  name: string;
  type: string;
  size: number;
}

/**
 * Resolves a canonical allowed image MIME type from `file.type`, normalizing
 * `"image/jpg"` and falling back to safe image filename extensions when mobile
 * pickers omit `file.type`.
 */
const MIME_ALIASES: Record<string, AllowedPhotoMimeType> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "image/x-png": "image/png",
};

export function resolvePhotoMimeType(
  file: Pick<PhotoFileLike, "name" | "type">,
): AllowedPhotoMimeType | null {
  const normalizedType =
    file.type.trim().toLowerCase().split(";")[0]?.trim() ?? "";

  if (normalizedType in MIME_ALIASES) {
    return MIME_ALIASES[normalizedType] ?? null;
  }
  if (
    (ALLOWED_PHOTO_MIME_TYPES as readonly string[]).includes(normalizedType)
  ) {
    return normalizedType as AllowedPhotoMimeType;
  }

  if (normalizedType === "" || normalizedType === "application/octet-stream") {
    const extension = file.name.trim().split(".").pop()?.toLowerCase() ?? "";
    return EXTENSION_TO_MIME[extension] ?? null;
  }

  return null;
}

export type PhotoBatchValidationResult<T extends PhotoFileLike = File> =
  | { valid: true; files: T[] }
  | { valid: false; error: string };

/**
 * Validates a batch of image files against total count, non-empty size,
 * maximum byte size, and the strict MIME type allowlist.
 */
export function validatePhotoBatch(
  files: FileList,
  existingCount?: number,
  maxFiles?: number,
): PhotoBatchValidationResult<File>;
export function validatePhotoBatch<T extends PhotoFileLike>(
  files: readonly T[],
  existingCount?: number,
  maxFiles?: number,
): PhotoBatchValidationResult<T>;
export function validatePhotoBatch<T extends PhotoFileLike>(
  files: FileList | readonly T[],
  existingCount = 0,
  maxFiles = MAX_ENTRY_PHOTOS,
): PhotoBatchValidationResult<T> {
  const fileArray = Array.from(files as Iterable<T>);
  const safeExisting = Math.max(0, existingCount);

  if (safeExisting + fileArray.length > maxFiles) {
    return {
      valid: false,
      error:
        maxFiles === 1
          ? "Only 1 image can be attached."
          : `You can attach up to ${maxFiles} photos per entry.`,
    };
  }

  for (const file of fileArray) {
    if (file.size <= 0) {
      return {
        valid: false,
        error: `"${file.name || "Selected file"}" is empty (0 bytes).`,
      };
    }

    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      return {
        valid: false,
        error: `"${file.name || "Selected file"}" exceeds the 10 MB size limit.`,
      };
    }

    if (!resolvePhotoMimeType(file)) {
      return {
        valid: false,
        error: `"${file.name || "Selected file"}" is not a supported image format (JPEG, PNG, WebP, GIF, HEIC, or HEIF).`,
      };
    }
  }

  return { valid: true, files: fileArray };
}

/**
 * Checks whether a storage path is a safe relative image path inside `diary-media`
 * without traversal sequences, URL schemes, or non-image extensions.
 */
export function isSafeDiaryStoragePath(path: string): boolean {
  if (typeof path !== "string") {
    return false;
  }

  const trimmed = path.trim();
  if (trimmed.length === 0 || trimmed.length > 500) {
    return false;
  }

  if (
    trimmed.startsWith("/") ||
    trimmed.includes("\\") ||
    trimmed.includes("..") ||
    trimmed.includes("://") ||
    trimmed.includes("?") ||
    trimmed.includes("#") ||
    trimmed.includes("%") ||
    trimmed.includes("\0")
  ) {
    return false;
  }

  const segments = trimmed.split("/");
  if (segments.length < 2) {
    return false;
  }

  for (const segment of segments) {
    if (
      !segment ||
      segment === "." ||
      segment === ".." ||
      !SAFE_SEGMENT_PATTERN.test(segment)
    ) {
      return false;
    }
  }

  const fileName = segments[segments.length - 1] ?? "";
  return ALLOWED_EXTENSION_PATTERN.test(fileName);
}

function generateSafeUuid(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}`;
}

/**
 * Builds a collision-free relative path inside `diary-media` without relying
 * on user-supplied filenames or untrusted path segments.
 */
export function buildDiaryStoragePath(
  scope: "entry" | "poster" | "avatar",
  userId: string,
  mimeType: string,
): string {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeUserId) {
    throw new Error("Invalid user identifier for storage path.");
  }

  const normalizedType = mimeType.trim().toLowerCase() as AllowedPhotoMimeType;
  const extension = MIME_TO_EXTENSION[normalizedType];
  if (!extension) {
    throw new Error(`Unsupported photo MIME type: ${mimeType}`);
  }

  const folder =
    scope === "poster" ? "posters" : scope === "avatar" ? "avatars" : "entries";
  const fileId = generateSafeUuid();
  return `${safeUserId}/${folder}/${fileId}.${extension}`;
}
