"use client";

import * as React from "react";
import { Loader2, Trash2 } from "lucide-react";

import { deleteEntryAction } from "@/app/(app)/entries/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { COPY } from "@/lib/copy";

export interface DeleteEntryDialogProps {
  entryId: string;
  movieTitle: string;
}

/**
 * Confirmation dialog for deleting a diary entry and its associated ratings.
 */
export function DeleteEntryDialog({
  entryId,
  movieTitle,
}: DeleteEntryDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const handleConfirmDelete = () => {
    setError(null);
    startTransition(async () => {
      const result = await deleteEntryAction(entryId);
      if (result?.error) {
        setError(result.error);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="destructive" size="sm">
          <Trash2 className="size-3.5" aria-hidden="true" />
          <span>{COPY.entryDetail.delete}</span>
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{COPY.entryForm.deleteEntryTitle}</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">{movieTitle}</span> —{" "}
            {COPY.entryForm.deleteEntryDesc}
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={isPending}>
              {COPY.entryForm.cancel}
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>{COPY.entryForm.deleting}</span>
              </>
            ) : (
              <span>{COPY.entryForm.confirmDelete}</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
