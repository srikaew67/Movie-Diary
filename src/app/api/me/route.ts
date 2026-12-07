import { NextResponse } from "next/server";

import { getSignedMediaUrls, isTestRuntime } from "@/lib/storage";
import { isSafeDiaryStoragePath } from "@/lib/storage-shared";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Returns the authenticated diary member's profile, role, and signed avatar URL
 * for client shell controls (such as the top-bar profile menu toggle).
 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ data: profile }, { data: allowed }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, avatar_url, accent_color")
      .eq("id", user.id)
      .maybeSingle(),
    user.email
      ? supabase
          .from("allowed_users")
          .select("username")
          .ilike("email", user.email)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const avatarPath =
    profile?.avatar_url && isSafeDiaryStoragePath(profile.avatar_url)
      ? profile.avatar_url
      : null;

  const signedUrls = avatarPath
    ? await getSignedMediaUrls([avatarPath], supabase, {
        useServerCache: !isTestRuntime(),
      })
    : {};

  const displayName =
    profile?.display_name?.trim() ||
    allowed?.username?.trim() ||
    user.email?.split("@")[0] ||
    "Diary Member";

  return NextResponse.json(
    {
      displayName,
      email: user.email ?? null,
      avatarUrl: avatarPath ? (signedUrls[avatarPath] ?? null) : null,
      accentColor: profile?.accent_color ?? null,
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}
