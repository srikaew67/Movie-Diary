import { ExternalLink } from "lucide-react";

import { cn } from "@/lib/utils";

export interface TmdbRatingBadgeProps {
  rating: number | string | null | undefined;
  size?: "xs" | "sm";
  showScale?: boolean;
  className?: string;
}

export function formatTenPointScore(
  raw: number | string | null | undefined,
): string | null {
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }
  const parsed = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 10) {
    return null;
  }
  return parsed.toFixed(1);
}

/**
 * Compact community rating badge displaying the cached TMDB score (`TMDB 8.4`).
 */
export function TmdbRatingBadge({
  rating,
  size = "xs",
  showScale = false,
  className,
}: TmdbRatingBadgeProps) {
  const formatted = formatTenPointScore(rating);
  if (!formatted) {
    return null;
  }

  return (
    <span
      data-testid="tmdb-rating-badge"
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-sky-600/30 bg-sky-500/10 font-medium text-sky-900 tabular-nums dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-300",
        size === "xs" ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-0.5 text-xs",
        className,
      )}
    >
      <span className="font-bold tracking-tight">TMDB</span>
      <span className="font-semibold">
        {formatted}
        {showScale ? " / 10" : ""}
      </span>
    </span>
  );
}

/**
 * Clickable outbound badge linking directly to the film's IMDb title page.
 */
export function ImdbLinkBadge({
  href,
  className,
}: {
  href: string | null | undefined;
  className?: string;
}) {
  if (!href) {
    return null;
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="imdb-link-badge"
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-400/15 px-2 py-0.5 text-xs font-bold tracking-tight text-amber-900 transition-colors hover:bg-amber-400/25 dark:border-amber-400/30 dark:bg-amber-400/12 dark:text-amber-300",
        className,
      )}
    >
      <span>IMDb</span>
      <ExternalLink className="size-3" aria-hidden="true" />
    </a>
  );
}
