"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Palette, Save } from "lucide-react";

import { updateProfileAction } from "@/app/settings/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, resolveAccentColor } from "@/lib/utils";

const ACCENT_PRESETS = [
  { label: "Terracotta", hex: "#A84B2F" },
  { label: "Deep Teal", hex: "#4A7C7C" },
  { label: "Amber Gold", hex: "#C48A3A" },
  { label: "Forest Sage", hex: "#4D7C5B" },
  { label: "Plum", hex: "#7C4A6E" },
  { label: "Slate Blue", hex: "#4A5D7C" },
] as const;

const DEFAULT_ACCENT_HEX = "#A84B2F";
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export interface ProfileSettingsFormProps {
  initialDisplayName: string;
  initialAccentColor: string | null;
}

/**
 * Interactive profile editor allowing the signed-in user to customize their
 * diary display name and accent color swatch.
 */
export function ProfileSettingsForm({
  initialDisplayName,
  initialAccentColor,
}: ProfileSettingsFormProps) {
  const router = useRouter();
  const resolvedInitialAccent = resolveAccentColor(
    initialAccentColor,
    DEFAULT_ACCENT_HEX,
  );

  const [displayName, setDisplayName] = React.useState(initialDisplayName);
  const [accentColor, setAccentColor] = React.useState(resolvedInitialAccent);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const previewColor = resolveAccentColor(accentColor, DEFAULT_ACCENT_HEX);
  const previewName = displayName.trim() || "Your Name";

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const trimmedName = displayName.trim();
    const trimmedColor = accentColor.trim();

    if (trimmedName.length < 1 || trimmedName.length > 60) {
      setErrorMessage("Display name must be between 1 and 60 characters.");
      return;
    }
    if (!HEX_COLOR_PATTERN.test(trimmedColor)) {
      setErrorMessage("Accent color must be a valid #RRGGBB hex color.");
      return;
    }

    startTransition(async () => {
      const result = await updateProfileAction({
        display_name: trimmedName,
        accent_color: trimmedColor,
      });

      if (result.error) {
        setErrorMessage(result.error);
        return;
      }

      setDisplayName(trimmedName);
      setAccentColor(trimmedColor);
      setStatusMessage("Profile updated.");
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="font-heading text-xl">Profile</CardTitle>
            <CardDescription>
              Customize the name and accent color shown beside your ratings and
              stats.
            </CardDescription>
          </div>
          <span
            className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background px-3 py-1 text-xs font-medium text-foreground"
            aria-label="Profile badge preview"
          >
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: previewColor }}
              aria-hidden="true"
            />
            <span>{previewName}</span>
          </span>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="settings-display-name">Display name</Label>
            <Input
              id="settings-display-name"
              name="display_name"
              type="text"
              maxLength={60}
              required
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                setStatusMessage(null);
              }}
              placeholder="e.g. Alex"
            />
            <p className="text-xs text-muted-foreground">
              1 to 60 characters. Appears on diary entries, watchlist picks, and
              charts.
            </p>
          </div>

          <div className="space-y-3">
            <Label className="inline-flex items-center gap-1.5">
              <Palette className="size-4 text-muted-foreground" aria-hidden="true" />
              <span>Accent color</span>
            </Label>

            <div
              role="group"
              aria-label="Preset accent colors"
              className="flex flex-wrap gap-2.5"
            >
              {ACCENT_PRESETS.map((preset) => {
                const isSelected =
                  accentColor.trim().toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    aria-label={`${preset.label} (${preset.hex})`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setAccentColor(preset.hex);
                      setErrorMessage(null);
                      setStatusMessage(null);
                    }}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      isSelected
                        ? "border-foreground bg-secondary text-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span
                      className="flex size-4 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: preset.hex }}
                      aria-hidden="true"
                    >
                      {isSelected ? <Check className="size-2.5" /> : null}
                    </span>
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-2">
                <Label
                  htmlFor="settings-accent-picker"
                  className="text-xs text-muted-foreground"
                >
                  Custom swatch
                </Label>
                <input
                  id="settings-accent-picker"
                  type="color"
                  aria-label="Custom accent color picker"
                  value={previewColor}
                  onChange={(event) => {
                    setAccentColor(event.target.value.toUpperCase());
                    setErrorMessage(null);
                    setStatusMessage(null);
                  }}
                  className="h-9 w-11 cursor-pointer rounded-md border border-input bg-background p-1"
                />
              </div>

              <div className="flex items-center gap-2">
                <Label
                  htmlFor="settings-accent-hex"
                  className="text-xs text-muted-foreground"
                >
                  Hex code
                </Label>
                <Input
                  id="settings-accent-hex"
                  name="accent_color"
                  type="text"
                  maxLength={7}
                  value={accentColor}
                  onChange={(event) => {
                    setAccentColor(event.target.value);
                    setStatusMessage(null);
                  }}
                  placeholder="#A84B2F"
                  className="w-28 font-mono text-sm uppercase"
                />
              </div>
            </div>
          </div>

          {errorMessage ? (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
          ) : null}

          {statusMessage ? (
            <p
              role="status"
              className="text-sm font-medium text-emerald-700 dark:text-emerald-400"
            >
              {statusMessage}
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={isPending} className="gap-1.5">
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              <span>Save profile</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
