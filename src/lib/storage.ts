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
 * Revalidation interval for signed `diary-media` URLs, set to half their
 * validity to keep URLs stable across requests for browser HTTP caching.
 */
export const SIGNED_URL_CACHE_TTL_SECONDS = 1800;

export interface GetSignedMediaUrlsOptions {
  useServerCache?: boolean;
}

class IncompleteMediaBatchError extends Error {
  constructor(readonly signedUrls: Record<string, string>) {
    super("Storage did not sign every path in the batch");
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

async function signMediaBatch(
  uniquePaths: string[],
  supabase: SupabaseClient<Database>,
): Promise<Record<string, string>> {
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

let cachedSignMediaBatch:
  | ((paths: string[]) => Promise<{
      signedUrls: Record<string, string>;
      expiresAt: number;
    } | null>)
  | undefined;

function getCachedSignMediaBatch() {
  cachedSignMediaBatch ??= unstable_cache(
    async (paths: string[]) => {
      const admin = createAdminClient();
      if (!admin) {
        return null;
      }

      const expiresAt = Date.now() + SIGNED_URL_EXPIRY_SECONDS * 1000;
      const signedUrls = await signMediaBatch(paths, admin);
      if (paths.some((path) => !signedUrls[path])) {
        throw new IncompleteMediaBatchError(signedUrls);
      }
      return { signedUrls, expiresAt };
    },
    ["diary-media-signed-batch"],
    { tags: ["diary-media"], revalidate: SIGNED_URL_CACHE_TTL_SECONDS },
  );
  return cachedSignMediaBatch;
}

/**
 * Generates signed URLs for authorized private media paths in one Storage
 * request. Complete batches are cached by their sorted paths when enabled.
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
    try {
      const cached = await getCachedSignMediaBatch()(uniquePaths.sort());
      // Next.js can serve stale entries while revalidating in the background.
      if (cached && cached.expiresAt > Date.now()) {
        return cached.signedUrls;
      }
    } catch (error) {
      return error instanceof IncompleteMediaBatchError ? error.signedUrls : {};
    }
  }

  return signMediaBatch(
    uniquePaths,
    client ?? (await getRequestSupabaseClient()),
  );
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
