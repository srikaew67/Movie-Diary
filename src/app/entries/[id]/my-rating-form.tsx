"use client";

import * as React from "react";
import { Loader2, Pencil, Star } from "lucide-react";

import { upsertMyRatingAction } from "@/app/entries/actions";
import { RatingInput } from "@/components/rating-input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface MyRatingFormProps {
  entryId: string;
  initialScore: number | null;
  initialNote: string | null;
  hasExistingRating: boolean;
  blindRatingActive?: boolean;
}

/**
 * Inline form allowing the authenticated user to submit or update ONLY their own
 * rating and personal note for an entry.
 */
export function MyRatingForm({
  entryId,
  initialScore,
  initialNote,
  hasExistingRating,
  blindRatingActive = false,
}: MyRatingFormProps) {
  const [isOpen, setIsOpen] = React.useState(!hasExistingRating);
  const [score, setScore] = React.useState<number | null>(initialScore ?? 7.5);
  const [note, setNote] = React.useState(initialNote ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [savedMessage, setSavedMessage] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSavedMessage(null);

    if (score === null) {
      setError("Please choose a rating score.");
      return;
    }

    startTransition(async () => {
      const result = await upsertMyRatingAction({
        entryId,
        score,
        note,
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      setSavedMessage("Your rating has been saved.");
      setIsOpen(false);
    });
  };

  if (hasExistingRating && !isOpen) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-card/60 px-4 py-3">
        <div className="text-sm text-muted-foreground">
          {savedMessage ? (
            <span className="font-medium text-primary">{savedMessage}</span>
          ) : (
            <span>Want to revise your score or personal thoughts?</span>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setSavedMessage(null);
            setIsOpen(true);
          }}
        >
          <Pencil className="size-3.5" aria-hidden="true" />
          <span>Edit my rating</span>
        </Button>
      </div>
    );
  }

  return (
    <Card className="border-primary/30 bg-card">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="inline-flex items-center gap-2">
              <Star className="size-4 text-primary" aria-hidden="true" />
              <span>{hasExistingRating ? "Edit your rating" : "Rate now"}</span>
            </CardTitle>
            <CardDescription>
              {blindRatingActive && !hasExistingRating
                ? "Submit your rating to unlock and reveal your partner's score and note."
                : "Your score and personal note are saved under your own profile."}
            </CardDescription>
          </div>
          {hasExistingRating ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsOpen(false)}
            >
              Close
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <RatingInput
            value={score}
            onChange={setScore}
            label="Your score"
            name="score"
          />

          <div className="space-y-1.5">
            <Label htmlFor="my-rating-note">Your personal note</Label>
            <Textarea
              id="my-rating-note"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Share what worked or didn't work for you..."
            />
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            {hasExistingRating ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
            ) : null}
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>
                  {hasExistingRating ? "Update my rating" : "Save my rating"}
                </span>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
