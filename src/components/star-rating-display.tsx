import { Star } from "lucide-react";

import { RATING_MAX } from "@/lib/config";
import { cn } from "@/lib/utils";

export interface StarRatingDisplayProps {
  score: number | null;
  size?: "xs" | "sm" | "md";
  colorClassName?: string;
  className?: string;
}

const ICON_SIZE_CLASSES: Record<
  NonNullable<StarRatingDisplayProps["size"]>,
  string
> = {
  xs: "size-3 sm:size-3.5",
  sm: "size-3",
  md: "size-5",
};

/**
 * Renders a single star at 0 (empty), 0.5 (left half filled), or 1 (full).
 */
export function StarGlyph({
  fill,
  size = "sm",
  colorClassName = "text-amber-500 dark:text-amber-400",
}: {
  fill: 0 | 0.5 | 1;
  size?: "xs" | "sm" | "md";
  colorClassName?: string;
}) {
  const iconClass = ICON_SIZE_CLASSES[size];

  if (fill === 1) {
    return (
      <span className={cn("relative inline-flex shrink-0", colorClassName)}>
        <Star
          aria-hidden="true"
          className={cn(iconClass, "fill-current")}
        />
      </span>
    );
  }

  if (fill === 0.5) {
    return (
      <span className="relative inline-flex shrink-0">
        <Star
          aria-hidden="true"
          className={cn(iconClass, "text-muted-foreground/30")}
        />
        <span
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 w-1/2 overflow-hidden",
            colorClassName,
          )}
        >
          <Star aria-hidden="true" className={cn(iconClass, "fill-current")} />
        </span>
      </span>
    );
  }

  return (
    <span className="relative inline-flex shrink-0 text-muted-foreground/30">
      <Star aria-hidden="true" className={iconClass} />
    </span>
  );
}

/**
 * Computes fill state (0, 0.5, or 1) for 1-based star index `starIndex` (`1..RATING_MAX`).
 */
export function getStarFill(score: number | null, starIndex: number): 0 | 0.5 | 1 {
  if (score === null || !Number.isFinite(score)) {
    return 0;
  }
  if (score >= starIndex) {
    return 1;
  }
  if (score >= starIndex - 0.5) {
    return 0.5;
  }
  return 0;
}

/**
 * Read-only 5-star rating visualization supporting 0.5-star increments from 0 to 5.
 */
export function StarRatingDisplay({
  score,
  size = "xs",
  colorClassName = "text-amber-500 dark:text-amber-400",
  className,
}: StarRatingDisplayProps) {
  const stars = Array.from({ length: RATING_MAX }, (_, idx) => idx + 1);

  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex items-center gap-px", className)}
    >
      {stars.map((starIndex) => (
        <span key={starIndex} data-star-index={starIndex} className="inline-flex">
          <StarGlyph
            fill={getStarFill(score, starIndex)}
            size={size}
            colorClassName={colorClassName}
          />
        </span>
      ))}
    </span>
  );
}
