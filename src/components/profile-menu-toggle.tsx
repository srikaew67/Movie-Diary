"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ChevronDown,
  LogOut,
  Moon,
  Settings,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { useTheme } from "next-themes";

import { signOutAction } from "@/app/(auth)/login/actions";
import { ProfileAvatar } from "@/components/profile-avatar";
import { COPY } from "@/lib/copy";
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
  "flex w-full touch-manipulation items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-foreground/7 focus-visible:bg-foreground/7 focus-visible:outline-none";

/**
 * Compact navbar profile trigger pill with a theme-aware dropdown menu for
 * Profile Settings, App Settings, Light/Dark mode switching, and Sign Out.
 */
export function ProfileMenuToggle({
  initialUser,
  className,
}: ProfileMenuToggleProps) {
  const [open, setOpen] = React.useState(false);
  const [menuPos, setMenuPos] = React.useState<{ top: number; right: number }>({
    top: 68,
    right: 16,
  });
  const [fetchedUser, setFetchedUser] = React.useState<ProfileMenuUser | null>(
    () => (initialUser ? null : cachedProfileUser),
  );
  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const updateMenuPosition = React.useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) {
      return;
    }
    const rect = trigger.getBoundingClientRect();
    setMenuPos({
      top: rect.bottom + 8,
      right: Math.max(16, window.innerWidth - rect.right),
    });
  }, []);

  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStoreMounted();
  const isDark = mounted && resolvedTheme === "dark";

  const activeUser = fetchedUser ?? initialUser ?? DEFAULT_USER;

  React.useEffect(() => {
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

    if (!initialUser) {
      void loadProfile();
    }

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

    updateMenuPosition();

    const handlePointerDown = (event: Event) => {
      const target = event.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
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
    window.addEventListener("resize", updateMenuPosition, { passive: true });
    window.addEventListener("scroll", updateMenuPosition, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition);
    };
  }, [open, updateMenuPosition]);

  const handleToggle = () => {
    if (!open) {
      updateMenuPosition();
    }
    setOpen((prev) => !prev);
  };

  const menuContent = (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Profile options"
      style={{ top: menuPos.top, right: menuPos.right }}
      className="fixed z-50 w-64 max-w-[calc(100vw-2rem)] origin-top-right animate-in rounded-2xl border border-white/70 bg-popover/95 p-1.5 text-popover-foreground shadow-[0_18px_40px_-10px_rgba(31,27,24,0.2),inset_0_1px_0_rgba(255,255,255,0.65)] ring-1 ring-border/50 backdrop-blur-2xl backdrop-saturate-180 duration-150 fade-in-0 zoom-in-95 supports-backdrop-filter:bg-popover/82 dark:border-white/15 dark:bg-popover/95 dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.12)] dark:supports-backdrop-filter:bg-popover/78"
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

      <div role="separator" className="my-1 border-t border-border/70" />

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
          <span>{COPY.profileMenu.profileSettings}</span>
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
          <span>{COPY.profileMenu.appSettings}</span>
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
              <span>{COPY.profileMenu.lightMode}</span>
            </>
          ) : (
            <>
              <Moon
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span>{COPY.profileMenu.darkMode}</span>
            </>
          )}
        </button>
      </div>

      <div role="separator" className="my-1 border-t border-border/70" />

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
          <span>{COPY.profileMenu.signOut}</span>
        </button>
      </form>
    </div>
  );

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={handleToggle}
        className="inline-flex h-9 touch-manipulation items-center gap-2 rounded-xl border border-border/60 bg-background/55 px-2.5 text-sm font-medium text-card-foreground shadow-2xs transition-colors hover:bg-background/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-w-[10.5rem] dark:border-white/12 dark:bg-white/6 dark:hover:bg-white/12"
      >
        <span className="sr-only">{COPY.profileMenu.profileMenu}</span>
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

      {open && mounted && typeof document !== "undefined"
        ? createPortal(menuContent, document.body)
        : null}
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
