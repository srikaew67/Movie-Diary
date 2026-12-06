"use client";

import * as React from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";

import { useI18n } from "@/components/i18n-provider";
import { StarGlyph, getStarFill } from "@/components/star-rating-display";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RATING_MAX, RATING_MIN, RATING_STEP } from "@/lib/config";
import { cn } from "@/lib/utils";

export interface RatingInputProps {
  value: number | null;
  onChange: (value: number | null) => void;
  allowClear?: boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
  label?: string;
  className?: string;
}

function snapRating(raw: number): number {
  const clamped = Math.min(RATING_MAX, Math.max(RATING_MIN, raw));
  const stepped = Math.round(clamped / RATING_STEP) * RATING_STEP;
  return Math.round(stepped * 10) / 10;
}

function formatRatingDraft(value: number | null): string {
  return value === null ? "" : value.toFixed(1);
}

/**
 * Touch-friendly 0–5 star rating control in 0.5 increments combining interactive stars,
 * large +/- stepper buttons, and direct numeric input.
 */
export function RatingInput({
  value,
  onChange,
  allowClear = false,
  disabled = false,
  id,
  name,
  label = "Rating",
  className,
}: RatingInputProps) {
  const { dict } = useI18n();
  const inputId = React.useId();
  const resolvedId = id ?? inputId;
  const [editingDraft, setEditingDraft] = React.useState<string | null>(null);
  const [hoverScore, setHoverScore] = React.useState<number | null>(null);
  const draft = editingDraft ?? formatRatingDraft(value);
  const displayScore = hoverScore ?? value;

  const handleDecrement = () => {
    if (disabled) return;
    setEditingDraft(null);
    if (value === null) {
      onChange(RATING_MIN);
      return;
    }
    onChange(snapRating(value - RATING_STEP));
  };

  const handleIncrement = () => {
    if (disabled) return;
    setEditingDraft(null);
    if (value === null) {
      onChange(snapRating(RATING_MIN + RATING_STEP));
      return;
    }
    onChange(snapRating(value + RATING_STEP));
  };

  const handleSelectStarScore = (nextScore: number) => {
    if (disabled) return;
    setEditingDraft(null);
    setHoverScore(null);
    onChange(snapRating(nextScore));
  };

  const handleNumericFocus = () => {
    setEditingDraft(formatRatingDraft(value));
  };

  const handleNumericChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const rawText = event.target.value;
    setEditingDraft(rawText);

    if (rawText.trim() === "") {
      if (allowClear) {
        onChange(null);
      }
      return;
    }

    const parsed = Number(rawText);
    if (!Number.isFinite(parsed)) {
      return;
    }

    if (parsed >= RATING_MIN && parsed <= RATING_MAX) {
      const steps = parsed / RATING_STEP;
      if (Math.abs(steps - Math.round(steps)) < 1e-9) {
        onChange(snapRating(parsed));
      }
    }
  };

  const handleNumericBlur = () => {
    if (editingDraft === null) {
      return;
    }

    if (editingDraft.trim() === "") {
      if (allowClear) {
        onChange(null);
      }
      setEditingDraft(null);
      return;
    }

    const parsed = Number(editingDraft);
    if (Number.isFinite(parsed)) {
      onChange(snapRating(parsed));
    }
    setEditingDraft(null);
  };

  const formattedDisplay =
    value === null ? `— / ${RATING_MAX}` : `${value.toFixed(1)} / ${RATING_MAX}`;

  return (
    <div
      className={cn(
        "space-y-3 rounded-xl border border-border/80 bg-card/80 p-4",
        className,
      )}
    >
      {name ? (
        <input
          type="hidden"
          name={name}
          value={value === null ? "" : String(value)}
        />
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={resolvedId}
          className="text-sm font-medium text-foreground"
        >
          {label}
        </label>
        <div className="flex items-center gap-2">
          <span
            data-testid="rating-display"
            className="font-heading text-2xl font-semibold tracking-tight text-primary tabular-nums"
          >
            {formattedDisplay}
          </span>
          {allowClear && value !== null ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={disabled}
              onClick={() => {
                setEditingDraft(null);
                onChange(null);
              }}
              aria-label="Clear rating"
              className="text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              <span>{dict.ratingForm.clear}</span>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          onClick={handleDecrement}
          disabled={disabled || (value !== null && value <= RATING_MIN)}
          aria-label={dict.ratingForm.decreaseLabel}
          className="size-10 shrink-0 rounded-xl"
        >
          <Minus className="size-4" aria-hidden="true" />
        </Button>

        <div
          data-testid="star-rating-group"
          role="group"
          aria-label={`${label} stars`}
          onMouseLeave={() => setHoverScore(null)}
          className="flex flex-1 flex-wrap items-center justify-center gap-1 py-1"
        >
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleSelectStarScore(0)}
            onMouseEnter={() => setHoverScore(0)}
            aria-label={dict.ratingForm.rateZeroLabel(RATING_MAX)}
            aria-pressed={value === 0}
            className={cn(
              "mr-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
              value === 0
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
            )}
          >
            0
          </button>

          {Array.from({ length: RATING_MAX }, (_, idx) => idx + 1).map(
            (starIndex) => {
              const halfScore = snapRating(starIndex - RATING_STEP);
              const fullScore = snapRating(starIndex);
              const fill = getStarFill(displayScore, starIndex);

              return (
                <div
                  key={starIndex}
                  className="relative inline-flex size-6 items-center justify-center sm:size-7"
                >
                  <StarGlyph
                    fill={fill}
                    size="md"
                    colorClassName="text-amber-500 dark:text-amber-400"
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSelectStarScore(halfScore)}
                    onMouseEnter={() => setHoverScore(halfScore)}
                    aria-label={dict.ratingForm.rateScoreLabel(
                      halfScore.toFixed(1),
                      RATING_MAX,
                    )}
                    aria-pressed={value === halfScore}
                    className="absolute inset-y-0 left-0 w-1/2 cursor-pointer rounded-l focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed"
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSelectStarScore(fullScore)}
                    onMouseEnter={() => setHoverScore(fullScore)}
                    aria-label={dict.ratingForm.rateScoreLabel(
                      fullScore.toFixed(1),
                      RATING_MAX,
                    )}
                    aria-pressed={value === fullScore}
                    className="absolute inset-y-0 right-0 w-1/2 cursor-pointer rounded-r focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed"
                  />
                </div>
              );
            },
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          onClick={handleIncrement}
          disabled={disabled || (value !== null && value >= RATING_MAX)}
          aria-label={dict.ratingForm.increaseLabel}
          className="size-10 shrink-0 rounded-xl"
        >
          <Plus className="size-4" aria-hidden="true" />
        </Button>

        <Input
          id={resolvedId}
          type="number"
          inputMode="decimal"
          min={RATING_MIN}
          max={RATING_MAX}
          step={RATING_STEP}
          value={draft}
          onFocus={handleNumericFocus}
          onChange={handleNumericChange}
          onBlur={handleNumericBlur}
          disabled={disabled}
          placeholder="0.0"
          aria-label={`${label} numeric input`}
          className="h-10 w-20 shrink-0 text-center font-medium tabular-nums"
        />
      </div>
    </div>
  );
}
