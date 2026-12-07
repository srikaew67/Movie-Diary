"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useI18n } from "@/components/i18n-provider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { getTodayDateString } from "@/lib/date";

const DynamicNewEntryForm = dynamic(
  () =>
    import("@/app/entries/new/new-entry-form").then(
      (mod) => mod.NewEntryForm,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-4 py-4" role="status" aria-busy="true">
        <span className="sr-only">Loading save memory form...</span>
        <Skeleton className="h-10 w-full rounded-md" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    ),
  },
);

interface LogMovieModalContextValue {
  openModal: () => void;
}

const LogMovieModalContext =
  React.createContext<LogMovieModalContextValue | null>(null);

/**
 * Provides a shared modal dialog for logging a new movie without navigating
 * away from the current page.
 */
export function LogMovieProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { dict } = useI18n();
  const pathname = usePathname() ?? "/";
  const [prevPathname, setPrevPathname] = React.useState(pathname);
  const [open, setOpen] = React.useState(false);
  const [sessionKey, setSessionKey] = React.useState(0);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    if (open) {
      setOpen(false);
    }
  }

  const openModal = React.useCallback(() => {
    setSessionKey((prev) => prev + 1);
    setOpen(true);
  }, []);

  const contextValue = React.useMemo(
    () => ({ openModal }),
    [openModal],
  );

  return (
    <LogMovieModalContext.Provider value={contextValue}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto bg-background p-6 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl font-semibold tracking-tight">
              {dict.entryForm.logTitle}
            </DialogTitle>
            <DialogDescription>
              {dict.entryForm.logSubtitle}
            </DialogDescription>
          </DialogHeader>
          {open ? (
            <DynamicNewEntryForm
              key={sessionKey}
              initialWatchedOn={getTodayDateString()}
              inDialog
              onCancel={() => setOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </LogMovieModalContext.Provider>
  );
}

export type LogMovieTriggerProps = Omit<
  React.ComponentProps<typeof Link>,
  "href"
> & {
  href?: string;
};

/**
 * Link to `/entries/new` that opens the Log Movie popup dialog when rendered
 * inside `LogMovieProvider` (falling back to regular navigation on `/entries/new`
 * or modified clicks).
 */
export function LogMovieTrigger({
  href = "/entries/new",
  onClick,
  ...props
}: LogMovieTriggerProps) {
  const modal = React.useContext(LogMovieModalContext);
  const pathname = usePathname() ?? "/";

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);

    if (
      event.defaultPrevented ||
      !modal ||
      pathname === "/entries/new" ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    modal.openModal();
  };

  return <Link href={href} onClick={handleClick} {...props} />;
}
