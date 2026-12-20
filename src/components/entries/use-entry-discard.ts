import * as React from "react";

import type { UploadedPhotoItem } from "@/components/photo-uploader";
import { COPY } from "@/lib/copy";
import { DIARY_MEDIA_BUCKET } from "@/lib/storage-shared";
import { createClient } from "@/lib/supabase/client";

export const EntryDiscardContext = React.createContext<React.RefObject<
  (() => boolean) | null
> | null>(null);

export function useEntryDiscard(
  dirty: boolean,
  busy: boolean,
  uploads: UploadedPhotoItem[],
) {
  // A failed response can follow a successful write, especially for manual posters.
  const [submitted] = React.useState(() => new Set<string>());
  const [discarded] = React.useState(() => new Set<string>());

  React.useEffect(() => {
    // Navigation can be interrupted after confirmation. Wait for the form to close.
    return () => {
      const paths = [...discarded].filter((path) => !submitted.has(path));
      if (paths.length) void removeDraftFiles(paths);
    };
  }, [discarded, submitted]);

  React.useEffect(() => {
    if (!dirty && !busy) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);

  function canLeave() {
    if (busy) return false;
    if (!dirty) return true;
    if (!window.confirm(COPY.entryForm.discard)) return false;
    for (const item of uploads) discarded.add(item.storage_path);
    return true;
  }

  const guard = React.useContext(EntryDiscardContext);
  React.useImperativeHandle(guard, () => canLeave);

  return {
    canLeave,
    onNavigate(event: { preventDefault(): void }) {
      if (!canLeave()) event.preventDefault();
    },
    markSubmitted(items: UploadedPhotoItem[]) {
      for (const item of items) submitted.add(item.storage_path);
    },
  };
}

async function removeDraftFiles(paths: string[]) {
  try {
    const { error } = await createClient()
      .storage.from(DIARY_MEDIA_BUCKET)
      .remove(paths);
    if (error) throw error;
  } catch {
    console.warn("Could not clean up discarded diary uploads.");
  }
}
