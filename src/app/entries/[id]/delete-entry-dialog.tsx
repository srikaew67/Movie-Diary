"use client";

import * as React from "react";
import { Loader2, Trash2 } from "lucide-react";

import { deleteEntryAction } from "@/app/entries/actions";
import { useI18n } from "@/components/i18n-provider";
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
  const { dict } = useI18n();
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
          <span>{dict.entryDetail.delete}</span>
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{dict.entryForm.deleteEntryTitle}</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">{movieTitle}</span> —{" "}
            {dict.entryForm.deleteEntryDesc}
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
              {dict.entryForm.cancel}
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
                <span>{dict.entryForm.deleting}</span>
              </>
            ) : (
              <span>{dict.entryForm.confirmDelete}</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
