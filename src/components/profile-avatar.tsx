import { cn, resolveAccentColor } from "@/lib/utils";

export interface ProfileAvatarProps {
  name: string;
  avatarUrl?: string | null;
  accentColor?: string | null;
  fallbackColor?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ProfileAvatarProps["size"]>, string> = {
  xs: "size-4 text-[9px]",
  sm: "size-6 text-[11px]",
  md: "size-9 text-sm",
  lg: "size-16 text-xl",
};

/**
 * Circular profile avatar rendering a signed storage image when available, or
 * a tinted initial badge in the member's accent color.
 */
export function ProfileAvatar({
  name,
  avatarUrl,
  accentColor,
  fallbackColor = "#A84B2F",
  size = "sm",
  className,
}: ProfileAvatarProps) {
  const color = resolveAccentColor(accentColor, fallbackColor);
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={`${name} profile picture`}
        className={cn(
          "shrink-0 rounded-full border-2 object-cover",
          SIZE_CLASSES[size],
          className,
        )}
        style={{ borderColor: color }}
      />
    );
  }

  if (size === "xs") {
    return (
      <span
        aria-hidden="true"
        className={cn("size-2 shrink-0 rounded-full", className)}
        style={{ backgroundColor: color }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-heading font-semibold text-white",
        SIZE_CLASSES[size],
        className,
      )}
      style={{ backgroundColor: color }}
    >
      {initial}
    </span>
  );
}
