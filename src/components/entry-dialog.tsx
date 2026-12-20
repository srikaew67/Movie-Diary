"use client";

import { createContext, useContext, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { COPY } from "@/lib/copy";

const OpenEntry = createContext<((id: string) => void) | null>(null);

export function EntryLink({
  id,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href"> & { id: string }) {
  const open = useContext(OpenEntry);
  return (
    <Link
      {...props}
      href={`/entries/${id}`}
      prefetch={false}
      aria-haspopup="dialog"
      onNavigate={(event) => {
        if (!open) return;
        event.preventDefault();
        open(id);
      }}
    />
  );
}

export function EntryDialogProvider({
  children,
  detail,
}: {
  children: ReactNode;
  detail: ReactNode;
}) {
  const router = useRouter();
  const trigger = useRef<HTMLElement | null>(null);

  function open(id: string) {
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const params = new URLSearchParams(window.location.search);
    params.delete("view");
    params.set("entry", id);
    router.push("/?" + params, { scroll: false });
  }

  function close() {
    if (trigger.current) {
      router.back();
      return;
    }
    const params = new URLSearchParams(window.location.search);
    params.delete("view");
    params.delete("entry");
    router.replace(params.size ? "/?" + params : "/", { scroll: false });
  }

  return (
    <OpenEntry.Provider value={open}>
      {children}
      <Dialog
        open={!!detail}
        onOpenChange={(next) => {
          if (!next) close();
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="max-h-[90dvh] overflow-y-auto bg-background p-3 pt-10 sm:max-w-4xl sm:p-6 sm:pt-10"
          onCloseAutoFocus={(event) => {
            if (trigger.current?.isConnected) {
              event.preventDefault();
              trigger.current.focus({ preventScroll: true });
            }
          }}
        >
          <DialogTitle className="sr-only">
            {COPY.entryDetail.dialogTitle}
          </DialogTitle>
          {detail}
        </DialogContent>
      </Dialog>
    </OpenEntry.Provider>
  );
}
