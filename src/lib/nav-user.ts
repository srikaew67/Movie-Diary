import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";

import type { ProfileMenuUser } from "@/components/profile-menu-toggle";
import { getDiaryProfiles } from "@/lib/entries";
import { isSafeDiaryStoragePath } from "@/lib/storage-shared";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";
import type { Database } from "@/types/database";

async function loadNavShellUser(
  client?: SupabaseClient<Database>,
): Promise<ProfileMenuUser | undefined> {
  const user = await getCurrentUser(client);
  if (!user) {
    return undefined;
  }

  const profiles = await getDiaryProfiles(client);
  const profile = profiles.find((entry) => entry.id === user.id) ?? null;
  const trimmedDisplayName = profile?.display_name?.trim();

  let allowedUsername: string | null = null;
  if (!trimmedDisplayName && user.email) {
    try {
      const supabase = client ?? (await getRequestSupabaseClient());
      const { data: allowed } = await supabase
        .from("allowed_users")
        .select("username")
        .ilike("email", user.email)
        .maybeSingle();
      allowedUsername = allowed?.username?.trim() || null;
    } catch {
      allowedUsername = null;
    }
  }

  const avatarUrl =
    profile?.avatar_url && isSafeDiaryStoragePath(profile.avatar_url)
      ? (profile.avatarSignedUrl ?? null)
      : null;

  const displayName =
    trimmedDisplayName ||
    allowedUsername ||
    user.email?.split("@")[0] ||
    "Diary Member";

  return {
    displayName,
    email: user.email ?? null,
    avatarUrl,
    accentColor: profile?.accent_color ?? null,
  };
}

const getCachedNavShellUser = cache(
  async (): Promise<ProfileMenuUser | undefined> => loadNavShellUser(),
);

/**
 * Resolves the authenticated member's `NavShell` profile payload on the server,
 * reusing per-request cached auth and profile queries when `client` is omitted.
 */
export async function getNavShellUser(
  client?: SupabaseClient<Database>,
): Promise<ProfileMenuUser | undefined> {
  if (client === undefined) {
    return getCachedNavShellUser();
  }
  return loadNavShellUser(client);
}
