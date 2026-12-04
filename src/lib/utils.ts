import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Validates a 6-digit hex color string, returning `fallback` when absent or malformed.
 */
export function resolveAccentColor(
  accentColor: string | null | undefined,
  fallback: string,
): string {
  if (accentColor && HEX_COLOR_PATTERN.test(accentColor.trim())) {
    return accentColor.trim();
  }
  return fallback;
}
