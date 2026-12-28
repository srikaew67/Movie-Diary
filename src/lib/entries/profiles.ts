import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { cache } from "react";

import { getSignedMediaUrls } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRequestSupabaseClient } from "@/lib/supabase/request-context";
import type { Database } from "@/types/database";
import type { EntryProfile } from "./types";

export const isTestRuntime = Boolean(
  process.env.VITEST || process.env.NODE_ENV === "test",
);

async function fetchRoleUserIdsUncached(): Promise<{
  ownerUserId: string | null;
  partnerUserId: string | null;
}> {
  const admin = createAdminClient();
  if (!admin) {
    return { ownerUserId: null, partnerUserId: null };
  }

  const [
    { data: allowedRows, error: allowedError },
    { data: usersData, error: usersError },
  ] = await Promise.all([
    admin.from("allowed_users").select("email, role"),
    admin.auth.admin.listUsers({ page: 1, perPage: 200 }),
  ]);

  if (allowedError || !allowedRows) {
    throw new Error(
      `Failed to fetch allowed_users: ${allowedError?.message ?? "missing data"}`,
    );
  }

  if (usersError || !usersData?.users) {
    throw new Error(
      `Failed to list auth users: ${usersError?.message ?? "missing data"}`,
    );
  }

  const emailToId = new Map<string, string>();
  for (const user of usersData.users) {
    if (user.email) {
      emailToId.set(user.email.trim().toLowerCase(), user.id);
    }
  }

  const ownerEmail = allowedRows
    .find((row) => row.role === "owner")
    ?.email.trim()
    .toLowerCase();
  const partnerEmail = allowedRows
    .find((row) => row.role === "partner")
    ?.email.trim()
    .toLowerCase();

  return {
    ownerUserId: ownerEmail ? (emailToId.get(ownerEmail) ?? null) : null,
    partnerUserId: partnerEmail ? (emailToId.get(partnerEmail) ?? null) : null,
  };
}

const getCachedRoleUserIds = isTestRuntime
  ? fetchRoleUserIdsUncached
  : unstable_cache(fetchRoleUserIdsUncached, ["diary-role-user-ids"], {
      tags: ["diary-roles"],
      revalidate: 3600,
    });

/**
 * Resolves the diary owner and partner Supabase user IDs from `allowed_users`
 * and Auth Admin `listUsers()`, cached across requests outside the test
 * runtime with a 1-hour TTL and `"diary-roles"` tag.
 */
export async function resolveRoleUserIds(): Promise<{
  ownerUserId: string | null;
  partnerUserId: string | null;
}> {
  try {
    return await getCachedRoleUserIds();
  } catch {
    return { ownerUserId: null, partnerUserId: null };
  }
}

async function loadDiaryProfiles(
  supabase: SupabaseClient<Database>,
  useServerCache: boolean,
): Promise<EntryProfile[]> {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, accent_color")
      .order("created_at", { ascending: true });

    if (error) {
      return [];
    }

    const profiles = (data ?? []) as EntryProfile[];
    const avatarPaths = profiles
      .map((profile) => profile.avatar_url)
      .filter((path): path is string => Boolean(path));

    if (avatarPaths.length === 0) {
      return profiles;
    }

    const signedAvatars = await getSignedMediaUrls(avatarPaths, supabase, {
      useServerCache,
    });
    return profiles.map((profile) => ({
      ...profile,
      avatarSignedUrl: profile.avatar_url
        ? (signedAvatars[profile.avatar_url] ?? null)
        : null,
    }));
  } catch {
    return [];
  }
}

const getCrossRequestDiaryProfiles = isTestRuntime
  ? null
  : unstable_cache(
      async (): Promise<EntryProfile[] | null> => {
        const admin = createAdminClient();
        if (!admin) {
          return null;
        }
        return loadDiaryProfiles(admin, true);
      },
      ["diary-profiles-list"],
      { tags: ["diary-profiles"], revalidate: 1800 },
    );

const getCachedDiaryProfiles = cache(async (): Promise<EntryProfile[]> => {
  if (getCrossRequestDiaryProfiles) {
    try {
      const cached = await getCrossRequestDiaryProfiles();
      if (cached && cached.length > 0) {
        return cached;
      }
    } catch {
      // Fall back to request-scoped authenticated client below.
    }
  }
  return loadDiaryProfiles(await getRequestSupabaseClient(), !isTestRuntime);
});

/**
 * Fetches all diary member profiles so UI views can display partner identity
 * before both users have submitted ratings. Default-client calls reuse a
 * cross-request cache (`"diary-profiles"` tag) outside test runtimes and are
 * deduplicated per request via `React.cache()`.
 */
export async function getDiaryProfiles(
  client?: SupabaseClient<Database>,
): Promise<EntryProfile[]> {
  if (client === undefined) {
    return getCachedDiaryProfiles();
  }
  return loadDiaryProfiles(client, false);
}
