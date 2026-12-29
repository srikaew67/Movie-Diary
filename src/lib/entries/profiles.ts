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

async function fetchRawDiaryProfiles(
  supabase: SupabaseClient<Database>,
): Promise<EntryProfile[]> {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url, accent_color")
      .order("created_at", { ascending: true });

    if (error) {
      return [];
    }

    return (data ?? []) as EntryProfile[];
  } catch {
    return [];
  }
}

async function attachSignedProfileAvatars(
  profiles: EntryProfile[],
  client: SupabaseClient<Database> | undefined,
  useServerCache: boolean,
): Promise<EntryProfile[]> {
  const avatarPaths = profiles
    .map((profile) => profile.avatar_url)
    .filter((path): path is string => Boolean(path));

  if (avatarPaths.length === 0) {
    return profiles;
  }

  try {
    const signedAvatars = await getSignedMediaUrls(avatarPaths, client, {
      useServerCache,
    });
    return profiles.map((profile) => ({
      ...profile,
      avatarSignedUrl: profile.avatar_url
        ? (signedAvatars[profile.avatar_url] ?? null)
        : null,
    }));
  } catch {
    return profiles;
  }
}

let cachedRawDiaryProfiles:
  | (() => Promise<EntryProfile[] | null>)
  | undefined;

function getCrossRequestRawDiaryProfiles() {
  cachedRawDiaryProfiles ??= unstable_cache(
    async (): Promise<EntryProfile[] | null> => {
      const admin = createAdminClient();
      if (!admin) {
        return null;
      }
      return fetchRawDiaryProfiles(admin);
    },
    ["diary-profiles-list"],
    { tags: ["diary-profiles"], revalidate: 3600 },
  );
  return cachedRawDiaryProfiles;
}

async function loadDiaryProfiles(
  client: SupabaseClient<Database> | undefined,
  useServerCache: boolean,
): Promise<EntryProfile[]> {
  let profiles: EntryProfile[] | null = null;

  if (useServerCache && client === undefined) {
    try {
      const cached = await getCrossRequestRawDiaryProfiles()();
      if (cached && cached.length > 0) {
        profiles = cached;
      }
    } catch {
      // Fall back to request-scoped authenticated client below.
    }
  }

  if (!profiles) {
    const supabase = client ?? (await getRequestSupabaseClient());
    profiles = await fetchRawDiaryProfiles(supabase);
  }

  if (profiles.length === 0) {
    return [];
  }

  return attachSignedProfileAvatars(profiles, client, useServerCache);
}

const getCachedDiaryProfiles = cache(async (): Promise<EntryProfile[]> => {
  return loadDiaryProfiles(undefined, !isTestRuntime);
});

export interface GetDiaryProfilesOptions {
  useServerCache?: boolean;
}

/**
 * Fetches all diary member profiles so UI views can display partner identity
 * before both users have submitted ratings. Raw profile rows are cached across
 * requests (`"diary-profiles"` tag) outside test runtimes while signed avatar
 * URLs are always resolved separately through `getSignedMediaUrls` so expiry
 * checks remain accurate.
 */
export async function getDiaryProfiles(
  client?: SupabaseClient<Database>,
  options?: GetDiaryProfilesOptions,
): Promise<EntryProfile[]> {
  if (client === undefined && options === undefined) {
    return getCachedDiaryProfiles();
  }
  const useServerCache =
    options?.useServerCache ?? (client === undefined && !isTestRuntime);
  return loadDiaryProfiles(client, useServerCache);
}
