"use client";

import * as React from "react";
import { EntryDiscardContext } from "@/components/entries/use-entry-discard";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { COPY } from "@/lib/copy";
import { getTodayDateString } from "@/lib/date";

const DynamicNewEntryForm = dynamic(
  () =>
    import("@/app/(app)/entries/new/new-entry-form").then(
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
export function LogMovieProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const [prevPathname, setPrevPathname] = React.useState(pathname);
  const canLeave = React.useRef<(() => boolean) | null>(null);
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

  const contextValue = React.useMemo(() => ({ openModal }), [openModal]);

  return (
    <LogMovieModalContext.Provider value={contextValue}>
      {children}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next || canLeave.current?.() !== false) setOpen(next);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto bg-background p-4 sm:max-w-2xl sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl font-semibold tracking-tight">
              {COPY.entryForm.logTitle}
            </DialogTitle>
            <DialogDescription>{COPY.entryForm.logSubtitle}</DialogDescription>
          </DialogHeader>
          {open ? (
            <EntryDiscardContext value={canLeave}>
              <DynamicNewEntryForm
                key={sessionKey}
                initialWatchedOn={getTodayDateString()}
                inDialog
                onCancel={() => setOpen(false)}
              />
            </EntryDiscardContext>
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
