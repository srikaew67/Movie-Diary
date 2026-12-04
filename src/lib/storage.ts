import type { SupabaseClient } from "@supabase/supabase-js";

import {
  DIARY_MEDIA_BUCKET,
  SIGNED_URL_EXPIRY_SECONDS,
  isSafeDiaryStoragePath,
} from "@/lib/storage-shared";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export * from "@/lib/storage-shared";

function filterUniqueSafePaths(paths: string[]): string[] {
  return Array.from(
    new Set(
      paths
        .map((path) => path.trim())
        .filter((path) => path.length > 0 && isSafeDiaryStoragePath(path)),
    ),
  );
}

/**
 * Generates short-lived signed URLs for private `diary-media` storage paths on
 * the server. Never uses public URLs and skips the Storage API when empty.
 */
export async function getSignedMediaUrls(
  paths: string[],
  client?: SupabaseClient<Database>,
): Promise<Record<string, string>> {
  const uniquePaths = filterUniqueSafePaths(paths);

  if (uniquePaths.length === 0) {
    return {};
  }

  const supabase = client ?? (await createClient());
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

  const supabase = client ?? (await createClient());
  if (!supabase?.storage) {
    return;
  }

  await supabase.storage.from(DIARY_MEDIA_BUCKET).remove(uniquePaths);
}
