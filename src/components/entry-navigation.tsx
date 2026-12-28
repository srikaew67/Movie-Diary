"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { COPY } from "@/lib/copy";
import { cn } from "@/lib/utils";

export const DIARY_RETURN_STORAGE_KEY = "movie-diary:diary-return-href";

const emptySubscribe = () => () => {};

function isSafeDiaryReturnHref(value: string | null): value is string {
  if (!value) {
    return false;
  }
  return value === "/" || (value.startsWith("/?") && !value.startsWith("//"));
}

function buildDiaryReturnHref(search: string): string {
  const params = new URLSearchParams(search);
  params.delete("view");
  params.delete("entry");
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

function saveCurrentDiaryHref(): void {
  if (typeof window === "undefined" || window.location.pathname !== "/") {
    return;
  }
  try {
    window.sessionStorage.setItem(
      DIARY_RETURN_STORAGE_KEY,
      buildDiaryReturnHref(window.location.search),
    );
  } catch {
    // Ignore storage failures in restricted browsing contexts.
  }
}

function readSavedDiaryHref(): string {
  if (typeof window === "undefined") {
    return "/";
  }
  try {
    const saved = window.sessionStorage.getItem(DIARY_RETURN_STORAGE_KEY);
    return isSafeDiaryReturnHref(saved) ? saved : "/";
  } catch {
    return "/";
  }
}

/**
 * Navigates to the full-page `/entries/[id]` view and remembers the active
 * Diary timeline query string so "Back to diary" restores filters/pagination.
 */
export function EntryLink({
  id,
  onClick,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href"> & { id: string }) {
  return (
    <Link
      {...props}
      href={`/entries/${id}`}
      prefetch={false}
      onClick={(event) => {
        saveCurrentDiaryHref();
        onClick?.(event);
      }}
    />
  );
}

/**
 * Returns from an entry detail page back to the Diary timeline, restoring
 * the last filtered/paginated query string when navigated from `/`.
 */
export function BackToDiaryLink({ className }: { className?: string }) {
  const href = useSyncExternalStore(
    emptySubscribe,
    readSavedDiaryHref,
    () => "/",
  );

  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
        className,
      )}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      <span>{COPY.entryDetail.backToDiary}</span>
    </Link>
  );
}
