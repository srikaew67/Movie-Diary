import { redirect } from "next/navigation";
import { Download, FileSpreadsheet, FileJson, LogOut, Palette, User } from "lucide-react";

import { signOutAction } from "@/app/login/actions";
import { AccountNameForm } from "@/app/settings/account-name-form";
import { ChangePasswordForm } from "@/app/settings/change-password-form";
import { ProfileSettingsForm } from "@/app/settings/profile-form";
import { NavShell } from "@/components/nav-shell";
import { SettingsTabs } from "@/components/settings-tabs";
import { ThemeToggle } from "@/components/theme-toggle";
import { COPY } from "@/lib/copy";
import { getNavShellUser } from "@/lib/nav-user";
import { getSignedMediaUrls, isTestRuntime } from "@/lib/storage";
import { isSafeDiaryStoragePath } from "@/lib/storage-shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getCurrentUser,
  getRequestSupabaseClient,
} from "@/lib/supabase/request-context";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
} = {}) {
  const [supabase, user] = await Promise.all([
    getRequestSupabaseClient(),
    getCurrentUser(),
  ]);

  if (!user) {
    redirect("/login");
  }

  const [
    resolvedSearchParams,
    { data: profile },
    { data: allowedUser },
    navUser,
  ] = await Promise.all([
    searchParams ?? Promise.resolve(undefined),
    supabase
      .from("profiles")
      .select("id, display_name, avatar_url, accent_color, created_at")
      .eq("id", user.id)
      .maybeSingle(),
    user.email
      ? supabase
          .from("allowed_users")
          .select("username")
          .ilike("email", user.email)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    getNavShellUser(),
  ]);
  const initialTab = resolvedSearchParams?.tab === "app" ? "app" : "profile";

  const initialDisplayName =
    profile?.display_name?.trim() ||
    user.email?.split("@")[0] ||
    "Diary Member";
  const initialAvatarPath =
    profile?.avatar_url && isSafeDiaryStoragePath(profile.avatar_url)
      ? profile.avatar_url
      : null;
  const signedAvatars = initialAvatarPath
    ? await getSignedMediaUrls([initialAvatarPath], supabase, {
        useServerCache: !isTestRuntime(),
      })
    : {};
  const initialAvatarSignedUrl = initialAvatarPath
    ? (signedAvatars[initialAvatarPath] ?? null)
    : null;

  const profileContent = (
    <>
      <ProfileSettingsForm
        initialDisplayName={initialDisplayName}
        initialAccentColor={profile?.accent_color ?? null}
        initialAvatarPath={initialAvatarPath}
        initialAvatarSignedUrl={initialAvatarSignedUrl}
      />

      <Card>
        <CardHeader>
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 font-heading text-xl">
              <User className="size-5 text-primary" aria-hidden="true" />
              <span>{COPY.settings.accountTitle}</span>
            </CardTitle>
            <CardDescription>{COPY.settings.accountDesc}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <AccountNameForm
            initialUsername={allowedUser?.username ?? null}
            userEmail={user.email ?? null}
          />

          <div className="border-t border-border/70 pt-5">
            <ChangePasswordForm />
          </div>

          <div className="border-t border-border/70 pt-4">
            <form action={signOutAction}>
              <Button type="submit" variant="outline" className="gap-2">
                <LogOut className="size-4" aria-hidden="true" />
                <span>{COPY.settings.signOut}</span>
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </>
  );

  const appContent = (
    <>
      <Card>
        <CardHeader>
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 font-heading text-xl">
              <Palette className="size-5 text-primary" aria-hidden="true" />
              <span>{COPY.settings.appearanceTitle}</span>
            </CardTitle>
            <CardDescription>{COPY.settings.appearanceDesc}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ThemeToggle />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 font-heading text-xl">
              <Download className="size-5 text-primary" aria-hidden="true" />
              <span>{COPY.settings.exportTitle}</span>
            </CardTitle>
            <CardDescription>{COPY.settings.exportDesc}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild variant="default" className="gap-2">
            <a href="/api/export?format=json">
              <FileJson className="size-4" aria-hidden="true" />
              <span>{COPY.settings.exportJson}</span>
            </a>
          </Button>

          <Button asChild variant="outline" className="gap-2">
            <a href="/api/export?format=csv">
              <FileSpreadsheet className="size-4" aria-hidden="true" />
              <span>{COPY.settings.exportCsv}</span>
            </a>
          </Button>
        </CardContent>
      </Card>
    </>
  );

  return (
    <NavShell initialUser={navUser}>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-1">
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {COPY.settings.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {COPY.settings.subtitle}
          </p>
        </header>

        <SettingsTabs
          defaultTab={initialTab}
          profileContent={profileContent}
          appContent={appContent}
        />
      </div>
    </NavShell>
  );
}
