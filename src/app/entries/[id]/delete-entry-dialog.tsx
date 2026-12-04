"use client";

import * as React from "react";
import { Loader2, Trash2 } from "lucide-react";

import { deleteEntryAction } from "@/app/entries/actions";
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
          <span>Delete</span>
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete diary entry?</DialogTitle>
          <DialogDescription>
            This will permanently remove your watch entry for{" "}
            <span className="font-medium text-foreground">{movieTitle}</span>{" "}
            along with both ratings and notes. This action cannot be undone.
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
              Cancel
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
                <span>Deleting...</span>
              </>
            ) : (
              <span>Delete entry</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
