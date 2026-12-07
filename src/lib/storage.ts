import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";

import {
  DIARY_MEDIA_BUCKET,
  SIGNED_URL_EXPIRY_SECONDS,
  isSafeDiaryStoragePath,
} from "@/lib/storage-shared";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRequestSupabaseClient } from "@/lib/supabase/request-context";
import type { Database } from "@/types/database";

export * from "@/lib/storage-shared";

/**
 * Server cache TTL for signed `diary-media` URLs (half of the 3600s URL expiry
 * so cached URLs always retain at least 30 minutes of remaining validity and
 * stay stable across requests for browser HTTP caching).
 */
export const SIGNED_URL_CACHE_TTL_SECONDS = 1800;

export interface GetSignedMediaUrlsOptions {
  useServerCache?: boolean;
}

const ADMIN_UNAVAILABLE_MESSAGE =
  "Admin client unavailable for signed media caching";

class AdminClientUnavailableError extends Error {
  constructor() {
    super(ADMIN_UNAVAILABLE_MESSAGE);
    this.name = "AdminClientUnavailableError";
  }
}

export function isTestRuntime(): boolean {
  return Boolean(process.env.VITEST || process.env.NODE_ENV === "test");
}

function filterUniqueSafePaths(paths: string[]): string[] {
  return Array.from(
    new Set(
      paths
        .map((path) => path.trim())
        .filter((path) => path.length > 0 && isSafeDiaryStoragePath(path)),
    ),
  );
}

let cachedSignMediaPath: ((path: string) => Promise<string>) | null = null;

function getCachedSignMediaPath(): (path: string) => Promise<string> {
  if (!cachedSignMediaPath) {
    cachedSignMediaPath = unstable_cache(
      async (path: string): Promise<string> => {
        const admin = createAdminClient();
        if (!admin) {
          throw new AdminClientUnavailableError();
        }

        const { data, error } = await admin.storage
          .from(DIARY_MEDIA_BUCKET)
          .createSignedUrls([path], SIGNED_URL_EXPIRY_SECONDS);

        if (error || !Array.isArray(data) || data.length === 0) {
          throw new Error(
            `Failed to sign media path: ${error?.message ?? "missing response data"}`,
          );
        }

        const item = data[0];
        if (!item || item.error || !item.signedUrl) {
          throw new Error(
            `Missing signed URL for media path: ${item?.error ?? "empty signedUrl"}`,
          );
        }

        return item.signedUrl;
      },
      ["diary-media-signed-url"],
      {
        tags: ["diary-media"],
        revalidate: SIGNED_URL_CACHE_TTL_SECONDS,
      },
    );
  }

  return cachedSignMediaPath;
}

async function signMediaUrlsUncached(
  uniquePaths: string[],
  client?: SupabaseClient<Database>,
): Promise<Record<string, string>> {
  const supabase = client ?? (await getRequestSupabaseClient());
  const { data, error } = await supabase.storage
    .from(DIARY_MEDIA_BUCKET)
    .createSignedUrls(uniquePaths, SIGNED_URL_EXPIRY_SECONDS);

  if (error || !Array.isArray(data)) {
    return {};
  }

  const urlMap: Record<string, string> = {};
  data.forEach((item, index) => {
    const key = item.path ?? uniquePaths[index];
    if (!item.error && key && item.signedUrl) {
      urlMap[key] = item.signedUrl;
    }
  });

  return urlMap;
}

/**
 * Generates short-lived signed URLs for private `diary-media` storage paths on
 * the server. Never uses public URLs and skips the Storage API when empty.
 *
 * When server caching is enabled (default outside tests when `client` is omitted,
 * or explicitly via `options.useServerCache`), signs each path via admin storage
 * wrapped in `unstable_cache` (TTL 1800s) so identical URLs are reused across
 * requests and browser HTTP caches hit; falls back to `client` if admin is unavailable.
 */
export async function getSignedMediaUrls(
  paths: string[],
  client?: SupabaseClient<Database>,
  options?: GetSignedMediaUrlsOptions,
): Promise<Record<string, string>> {
  const uniquePaths = filterUniqueSafePaths(paths);

  if (uniquePaths.length === 0) {
    return {};
  }

  const shouldUseCache =
    options?.useServerCache ?? (client === undefined && !isTestRuntime());

  if (shouldUseCache) {
    const sortedPaths = [...uniquePaths].sort();
    const cachedSignPath = getCachedSignMediaPath();
    let adminUnavailable = false;

    const entries = await Promise.all(
      sortedPaths.map(async (path) => {
        try {
          const signedUrl = await cachedSignPath(path);
          return [path, signedUrl] as const;
        } catch (error) {
          if (
            error instanceof AdminClientUnavailableError ||
            (error instanceof Error &&
              error.message === ADMIN_UNAVAILABLE_MESSAGE)
          ) {
            adminUnavailable = true;
          }
          return [path, null] as const;
        }
      }),
    );

    if (adminUnavailable) {
      return signMediaUrlsUncached(sortedPaths, client);
    }

    const urlMap: Record<string, string> = {};
    for (const [path, signedUrl] of entries) {
      if (signedUrl) {
        urlMap[path] = signedUrl;
      }
    }
    return urlMap;
  }

  return signMediaUrlsUncached(uniquePaths, client);
}

/**
 * Best-effort removal of storage objects from the private `diary-media` bucket.
 */
export async function removeDiaryMediaObjects(
  paths: string[],
  client?: SupabaseClient<Database>,
): Promise<void> {
  const uniquePaths = filterUniqueSafePaths(paths);

  if (uniquePaths.length === 0) {
    return;
  }

  const supabase = client ?? (await getRequestSupabaseClient());
  if (!supabase?.storage) {
    return;
  }

  await supabase.storage.from(DIARY_MEDIA_BUCKET).remove(uniquePaths);
}
