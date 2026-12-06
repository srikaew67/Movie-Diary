"use client";

import * as React from "react";
import { Loader2, Pencil, Star } from "lucide-react";

import { upsertMyRatingAction } from "@/app/entries/actions";
import { useI18n } from "@/components/i18n-provider";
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
  const { dict } = useI18n();
  const [isOpen, setIsOpen] = React.useState(!hasExistingRating);
  const [score, setScore] = React.useState<number | null>(initialScore ?? 3.5);
  const [note, setNote] = React.useState(initialNote ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [savedMessage, setSavedMessage] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSavedMessage(null);

    if (score === null) {
      setError(dict.ratingForm.chooseScoreError);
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

      setSavedMessage(dict.ratingForm.ratingSaved);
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
            <span>{dict.ratingForm.revisePrompt}</span>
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
          <span>{dict.ratingForm.editMyRating}</span>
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
              <span>
                {hasExistingRating
                  ? dict.ratingForm.editYourRating
                  : dict.ratingForm.rateNow}
              </span>
            </CardTitle>
            <CardDescription>
              {blindRatingActive && !hasExistingRating
                ? dict.ratingForm.blindPrompt
                : dict.ratingForm.regularPrompt}
            </CardDescription>
          </div>
          {hasExistingRating ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsOpen(false)}
            >
              {dict.ratingForm.close}
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <RatingInput
            value={score}
            onChange={setScore}
            label={dict.ratingForm.yourScore}
            name="score"
          />

          <div className="space-y-1.5">
            <Label htmlFor="my-rating-note">
              {dict.ratingForm.yourPersonalNote}
            </Label>
            <Textarea
              id="my-rating-note"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={dict.ratingForm.notePlaceholder}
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
                {dict.entryForm.cancel}
              </Button>
            ) : null}
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>{dict.entryForm.saving}</span>
                </>
              ) : (
                <span>
                  {hasExistingRating
                    ? dict.ratingForm.updateMyRating
                    : dict.ratingForm.saveMyRating}
                </span>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
