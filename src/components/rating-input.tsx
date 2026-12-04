"use client";

import * as React from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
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
 * Touch-friendly 0–10 rating control in 0.5 increments combining a shadcn Slider,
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
  const inputId = React.useId();
  const resolvedId = id ?? inputId;
  const [editingDraft, setEditingDraft] = React.useState<string | null>(null);
  const draft = editingDraft ?? formatRatingDraft(value);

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

  const handleSliderChange = (values: number[]) => {
    if (disabled) return;
    setEditingDraft(null);
    const next = values[0];
    if (typeof next === "number" && Number.isFinite(next)) {
      onChange(snapRating(next));
    }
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
              <span>Clear</span>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          onClick={handleDecrement}
          disabled={disabled || (value !== null && value <= RATING_MIN)}
          aria-label="Decrease rating (-)"
          className="size-11 shrink-0 rounded-xl"
        >
          <Minus className="size-4" aria-hidden="true" />
        </Button>

        <div className="flex-1 px-1 py-2">
          <Slider
            min={RATING_MIN}
            max={RATING_MAX}
            step={RATING_STEP}
            value={[value ?? RATING_MIN]}
            onValueChange={handleSliderChange}
            disabled={disabled}
            aria-label={label}
            className={cn(
              "[&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-track]]:h-2",
              value === null && "opacity-60",
            )}
          />
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          onClick={handleIncrement}
          disabled={disabled || (value !== null && value >= RATING_MAX)}
          aria-label="Increase rating (+)"
          className="size-11 shrink-0 rounded-xl"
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
          className="h-11 w-20 shrink-0 text-center font-medium tabular-nums"
        />
      </div>
    </div>
  );
}
