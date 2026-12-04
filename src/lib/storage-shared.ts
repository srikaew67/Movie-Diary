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

const ALLOWED_EXTENSION_PATTERN = /\.(jpe?g|png|webp|gif|heic|heif)$/i;
const SAFE_SEGMENT_PATTERN = /^[a-zA-Z0-9_.-]+$/;

export interface PhotoFileLike {
  name: string;
  type: string;
  size: number;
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

    const normalizedType = file.type.trim().toLowerCase();
    if (
      !(ALLOWED_PHOTO_MIME_TYPES as readonly string[]).includes(normalizedType)
    ) {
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

/**
 * Builds a collision-free relative path inside `diary-media` without relying
 * on user-supplied filenames or untrusted path segments.
 */
export function buildDiaryStoragePath(
  scope: "entry" | "poster",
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

  const folder = scope === "poster" ? "posters" : "entries";
  const fileId = crypto.randomUUID();
  return `${safeUserId}/${folder}/${fileId}.${extension}`;
}
