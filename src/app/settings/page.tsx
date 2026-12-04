import { redirect } from "next/navigation";
import { Download, FileSpreadsheet, FileJson, LogOut, Palette, User } from "lucide-react";

import { signOutAction } from "@/app/login/actions";
import { ProfileSettingsForm } from "@/app/settings/profile-form";
import { NavShell } from "@/components/nav-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, accent_color, created_at")
    .eq("id", user.id)
    .maybeSingle();

  const initialDisplayName =
    profile?.display_name?.trim() ||
    user.email?.split("@")[0] ||
    "Diary Member";

  return (
    <NavShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-1">
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your diary profile, export your cinema archive, and check
            your account session.
          </p>
        </header>

        <ProfileSettingsForm
          initialDisplayName={initialDisplayName}
          initialAccentColor={profile?.accent_color ?? null}
        />

        <Card>
          <CardHeader>
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 font-heading text-xl">
                <Palette className="size-5 text-primary" aria-hidden="true" />
                <span>Appearance</span>
              </CardTitle>
              <CardDescription>
                Choose between warm cream paper, cozy cinema dark mode, or your
                device&apos;s system setting.
              </CardDescription>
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
                <span>Data Export</span>
              </CardTitle>
              <CardDescription>
                Download a complete copy of your diary entries and watchlist at
                any time. Hidden blind ratings remain redacted until you submit
                your own score.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild variant="default" className="gap-2">
              <a href="/api/export?format=json">
                <FileJson className="size-4" aria-hidden="true" />
                <span>Export JSON</span>
              </a>
            </Button>

            <Button asChild variant="outline" className="gap-2">
              <a href="/api/export?format=csv">
                <FileSpreadsheet className="size-4" aria-hidden="true" />
                <span>Export CSV</span>
              </a>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 font-heading text-xl">
                <User className="size-5 text-primary" aria-hidden="true" />
                <span>Account</span>
              </CardTitle>
              <CardDescription>
                Signed in to your private two-person Movie Diary.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5 text-sm">
              <p className="font-medium text-foreground">
                {user.email ?? "Authenticated member"}
              </p>
              <p className="text-xs text-muted-foreground">
                Allowlisted account session
              </p>
            </div>

            <form action={signOutAction}>
              <Button type="submit" variant="outline" className="gap-2">
                <LogOut className="size-4" aria-hidden="true" />
                <span>Sign out</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </NavShell>
  );
}
