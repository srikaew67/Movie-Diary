"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  Languages,
  LogOut,
  Moon,
  Settings,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { useTheme } from "next-themes";

import { signOutAction } from "@/app/login/actions";
import { useI18n } from "@/components/i18n-provider";
import { ProfileAvatar } from "@/components/profile-avatar";
import { cn } from "@/lib/utils";

export const PROFILE_UPDATED_EVENT = "movie-diary:profile-updated";

export interface ProfileMenuUser {
  displayName: string;
  email?: string | null;
  avatarUrl?: string | null;
  accentColor?: string | null;
}

export interface ProfileMenuToggleProps {
  initialUser?: ProfileMenuUser;
  className?: string;
}

const DEFAULT_USER: ProfileMenuUser = {
  displayName: "Account",
  email: null,
  avatarUrl: null,
  accentColor: null,
};

const emptySubscribe = () => () => {};

let cachedProfileUser: ProfileMenuUser | null = null;

const MENU_ITEM_CLASS =
  "flex w-full touch-manipulation items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/70 focus-visible:bg-muted/70 focus-visible:outline-none";

/**
 * Compact navbar profile trigger pill with a theme-aware dropdown menu for
 * Profile Settings, App Settings, Light/Dark mode switching, and Sign Out.
 */
export function ProfileMenuToggle({
  initialUser,
  className,
}: ProfileMenuToggleProps) {
  const [open, setOpen] = React.useState(false);
  const [fetchedUser, setFetchedUser] = React.useState<ProfileMenuUser | null>(
    () => initialUser ?? cachedProfileUser,
  );
  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  const { resolvedTheme, setTheme } = useTheme();
  const { locale, dict, setLocale } = useI18n();
  const mounted = useSyncExternalStoreMounted();
  const isDark = mounted && resolvedTheme === "dark";

  const activeUser = initialUser ?? fetchedUser ?? DEFAULT_USER;

  React.useEffect(() => {
    if (initialUser) {
      return;
    }

    let cancelled = false;

    const loadProfile = async () => {
      if (typeof fetch !== "function") {
        return;
      }
      try {
        const response = await fetch("/api/me", {
          credentials: "same-origin",
        });
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as ProfileMenuUser;
        if (!cancelled && data && typeof data.displayName === "string") {
          cachedProfileUser = data;
          setFetchedUser(data);
        }
      } catch {
        // Ignore network errors in test or offline shells; fallback label remains usable.
      }
    };

    void loadProfile();

    const handleProfileUpdated = () => {
      void loadProfile();
    };

    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    };
  }, [initialUser]);

  React.useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: Event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-9 touch-manipulation items-center gap-2 rounded-xl border border-border/80 bg-card px-2.5 text-sm font-medium text-card-foreground shadow-xs transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-w-[10.5rem]"
      >
        <span className="sr-only">{dict.profileMenu.profileMenu}</span>
        <ProfileAvatar
          name={activeUser.displayName}
          avatarUrl={activeUser.avatarUrl}
          accentColor={activeUser.accentColor}
          size="sm"
        />
        <span className="max-w-[6.5rem] truncate text-foreground sm:max-w-[8.5rem]">
          {activeUser.displayName}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "ml-auto size-4 shrink-0 text-muted-foreground transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Profile options"
          className="absolute right-0 z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] origin-top-right rounded-2xl border border-border/80 bg-card p-1.5 text-card-foreground shadow-xl ring-1 ring-black/5 dark:ring-white/10"
        >
          <div className="flex items-center gap-3 px-3 py-2.5">
            <ProfileAvatar
              name={activeUser.displayName}
              avatarUrl={activeUser.avatarUrl}
              accentColor={activeUser.accentColor}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">
                {activeUser.displayName}
              </p>
              {activeUser.email ? (
                <p className="truncate text-xs text-muted-foreground">
                  {activeUser.email}
                </p>
              ) : null}
            </div>
          </div>

          <div
            role="separator"
            className="my-1 border-t border-border/70"
          />

          <div className="space-y-0.5 py-0.5">
            <Link
              href="/settings?tab=profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className={MENU_ITEM_CLASS}
            >
              <SlidersHorizontal
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span>{dict.profileMenu.profileSettings}</span>
            </Link>

            <Link
              href="/settings?tab=app"
              role="menuitem"
              onClick={() => setOpen(false)}
              className={MENU_ITEM_CLASS}
            >
              <Settings
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span>{dict.profileMenu.appSettings}</span>
            </Link>

            <button
              type="button"
              role="menuitem"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className={MENU_ITEM_CLASS}
            >
              {isDark ? (
                <>
                  <Sun
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>{dict.profileMenu.lightMode}</span>
                </>
              ) : (
                <>
                  <Moon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>{dict.profileMenu.darkMode}</span>
                </>
              )}
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => setLocale(locale === "th" ? "en" : "th")}
              className={MENU_ITEM_CLASS}
            >
              <Languages
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span>
                {locale === "th"
                  ? dict.profileMenu.switchToEnglish
                  : dict.profileMenu.switchToThai}
              </span>
            </button>
          </div>

          <div
            role="separator"
            className="my-1 border-t border-border/70"
          />

          <form action={signOutAction} className="pt-0.5">
            <button
              type="submit"
              role="menuitem"
              className={cn(
                MENU_ITEM_CLASS,
                "hover:bg-destructive/10 hover:text-destructive focus-visible:bg-destructive/10 focus-visible:text-destructive",
              )}
            >
              <LogOut
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span>{dict.profileMenu.signOut}</span>
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function useSyncExternalStoreMounted(): boolean {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}
