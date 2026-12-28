"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bookmark,
  Compass,
  Film,
  Settings,
  type LucideIcon,
} from "lucide-react";

import { LogMovieProvider } from "@/components/log-movie-dialog";
import {
  ProfileMenuToggle,
  type ProfileMenuUser,
} from "@/components/profile-menu-toggle";
import { COPY } from "@/lib/copy";
import { cn } from "@/lib/utils";

const NAV_ITEMS: ReadonlyArray<{
  href: string;
  labelKey: "diary" | "explore" | "watchlist" | "stats" | "settings";
  icon: LucideIcon;
}> = [
  { href: "/", labelKey: "diary", icon: Film },
  { href: "/explore", labelKey: "explore", icon: Compass },
  { href: "/watchlist", labelKey: "watchlist", icon: Bookmark },
  { href: "/stats", labelKey: "stats", icon: BarChart3 },
  { href: "/settings", labelKey: "settings", icon: Settings },
];

export type NavShellProps = {
  children: ReactNode;
  initialUser?: ProfileMenuUser;
};

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function TmdbLogo() {
  return (
    <svg
      role="img"
      aria-label="TMDB logo"
      viewBox="0 0 120 16"
      className="h-3.5 w-auto shrink-0 text-primary"
      fill="currentColor"
    >
      <text
        x="0"
        y="13"
        fontFamily="system-ui, sans-serif"
        fontSize="13"
        fontWeight="800"
        letterSpacing="1.2"
      >
        TMDB
      </text>
      <rect x="48" y="3" width="68" height="10" rx="5" opacity="0.22" />
    </svg>
  );
}

/**
 * Authenticated application shell with desktop top bar, mobile bottom
 * navigation, sign-out control, and required TMDB attribution footer.
 */
export function NavShell({ children, initialUser }: NavShellProps) {
  const pathname = usePathname() ?? "/";

  return (
    <LogMovieProvider>
      <div className="flex min-h-dvh flex-col">
        <header className="pointer-events-none sticky top-3 z-40 mx-auto hidden w-full max-w-5xl px-4 md:block md:px-6">
          <div className="pointer-events-auto flex h-14 items-center justify-between gap-4 rounded-2xl border border-white/60 bg-card/85 px-3.5 shadow-[0_8px_30px_-6px_rgba(31,27,24,0.12),inset_0_1px_0_rgba(255,255,255,0.65)] ring-1 ring-border/50 backdrop-blur-xl backdrop-saturate-150 supports-backdrop-filter:bg-card/60 sm:px-4 dark:border-white/12 dark:bg-card/80 dark:shadow-[0_8px_30px_-6px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] dark:supports-backdrop-filter:bg-card/55">
            <Link
              href="/"
              className="flex items-center gap-2 font-heading text-xl font-semibold tracking-tight text-foreground"
            >
              <Film className="size-5 text-primary" aria-hidden="true" />
              <span>{COPY.nav.brand}</span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-1 md:flex"
            >
              {NAV_ITEMS.map(({ href, labelKey, icon: Icon }) => {
                const active = isActiveRoute(pathname, href);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary/12 text-primary shadow-2xs ring-1 ring-primary/20 dark:bg-primary/18 dark:ring-primary/30"
                        : "text-muted-foreground hover:bg-foreground/6 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    <span>{COPY.nav[labelKey]}</span>
                  </Link>
                );
              })}
            </nav>

            <ProfileMenuToggle initialUser={initialUser} />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 outline-none md:px-6"
        >
          {children}
        </main>

        <footer className="border-t border-dashed border-border/80 bg-card/50 pb-24 md:pb-6">
          <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-xs text-muted-foreground sm:flex-row sm:text-left md:px-6">
            <div className="flex items-center gap-2.5">
              <TmdbLogo />
              <p>{COPY.nav.tmdbAttribution}</p>
            </div>
            <span className="font-heading text-xs text-muted-foreground">
              {COPY.nav.tagline}
            </span>
          </div>
        </footer>

        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-3 bottom-3 z-30 rounded-2xl border border-white/60 bg-card/85 pb-[env(safe-area-inset-bottom)] shadow-[0_8px_30px_-6px_rgba(31,27,24,0.16),inset_0_1px_0_rgba(255,255,255,0.65)] ring-1 ring-border/50 backdrop-blur-xl backdrop-saturate-150 supports-backdrop-filter:bg-card/65 md:hidden dark:border-white/12 dark:bg-card/80 dark:shadow-[0_8px_30px_-6px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] dark:supports-backdrop-filter:bg-card/60"
        >
          <div className="grid grid-cols-5 gap-1 p-1.5">
            {NAV_ITEMS.map(({ href, labelKey, icon: Icon }) => {
              const active = isActiveRoute(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors",
                    active
                      ? "bg-primary/12 text-primary ring-1 ring-primary/20 dark:bg-primary/18 dark:ring-primary/30"
                      : "text-muted-foreground hover:bg-foreground/6 hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  <span>{COPY.nav[labelKey]}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </LogMovieProvider>
  );
}
