"use client";

import { useRef, type ReactNode } from "react";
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

import { EntryDiscardContext } from "@/components/entries/use-entry-discard";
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
  const canLeave = useRef<(() => boolean) | null>(null);
  function guardNavigation(event: { preventDefault(): void }) {
    if (canLeave.current?.() === false) event.preventDefault();
  }
  const pathname = usePathname() ?? "/";

  return (
    <LogMovieProvider>
      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 md:px-6">
            <Link onNavigate={guardNavigation}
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
                  <Link onNavigate={guardNavigation}
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    <span>{COPY.nav[labelKey]}</span>
                  </Link>
                );
              })}
            </nav>

            <ProfileMenuToggle onNavigate={guardNavigation} initialUser={initialUser} />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-8 outline-none md:px-6"
        >
          <EntryDiscardContext value={canLeave}>{children}</EntryDiscardContext>
        </main>

        <footer className="border-t border-dashed border-border/80 bg-card/50 pb-20 md:pb-6">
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
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur md:hidden"
        >
          <div className="grid grid-cols-5">
            {NAV_ITEMS.map(({ href, labelKey, icon: Icon }) => {
              const active = isActiveRoute(pathname, href);
              return (
                <Link onNavigate={guardNavigation}
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors",
                    active
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground",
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
