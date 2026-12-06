"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Palette, Save, Trash2 } from "lucide-react";

import { updateProfileAction } from "@/app/settings/actions";
import { useI18n } from "@/components/i18n-provider";
import {
  PhotoUploader,
  type UploadedPhotoItem,
} from "@/components/photo-uploader";
import { ProfileAvatar } from "@/components/profile-avatar";
import { PROFILE_UPDATED_EVENT } from "@/components/profile-menu-toggle";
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
  initialAvatarPath?: string | null;
  initialAvatarSignedUrl?: string | null;
}

/**
 * Interactive profile editor allowing the signed-in user to customize their
 * diary display name, profile picture, and accent color swatch.
 */
export function ProfileSettingsForm({
  initialDisplayName,
  initialAccentColor,
  initialAvatarPath = null,
  initialAvatarSignedUrl = null,
}: ProfileSettingsFormProps) {
  const { dict } = useI18n();
  const router = useRouter();
  const resolvedInitialAccent = resolveAccentColor(
    initialAccentColor,
    DEFAULT_ACCENT_HEX,
  );

  const [savedBaseline, setSavedBaseline] = React.useState({
    displayName: initialDisplayName.trim(),
    accentColor: resolvedInitialAccent.toUpperCase(),
    avatarPath: initialAvatarPath,
    avatarSignedUrl: initialAvatarSignedUrl,
  });
  const [displayName, setDisplayName] = React.useState(initialDisplayName);
  const [accentColor, setAccentColor] = React.useState(resolvedInitialAccent);
  const [uploadedAvatar, setUploadedAvatar] = React.useState<
    UploadedPhotoItem[]
  >([]);
  const [removedExistingAvatar, setRemovedExistingAvatar] =
    React.useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const previewColor = resolveAccentColor(accentColor, DEFAULT_ACCENT_HEX);
  const previewName = displayName.trim() || "Your Name";
  const activeAvatarPreviewUrl =
    uploadedAvatar[0]?.previewUrl ??
    (!removedExistingAvatar ? savedBaseline.avatarSignedUrl : null);
  const hasExistingAvatar = Boolean(
    savedBaseline.avatarPath && !removedExistingAvatar,
  );
  const nextAvatarPath =
    uploadedAvatar[0]?.storage_path ??
    (removedExistingAvatar ? null : savedBaseline.avatarPath);
  const hasChanges =
    displayName.trim() !== savedBaseline.displayName ||
    accentColor.trim().toUpperCase() !== savedBaseline.accentColor ||
    nextAvatarPath !== savedBaseline.avatarPath;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!hasChanges || isPending || isUploadingAvatar) {
      return;
    }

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
      const payload: {
        display_name: string;
        accent_color: string;
        avatar_url?: string | null;
      } = {
        display_name: trimmedName,
        accent_color: trimmedColor,
      };
      if (nextAvatarPath !== savedBaseline.avatarPath) {
        payload.avatar_url = nextAvatarPath;
      }

      const result = await updateProfileAction(payload);

      if (result.error) {
        setErrorMessage(result.error);
        return;
      }

      setSavedBaseline({
        displayName: trimmedName,
        accentColor: trimmedColor.toUpperCase(),
        avatarPath: nextAvatarPath,
        avatarSignedUrl:
          uploadedAvatar[0]?.previewUrl ??
          (removedExistingAvatar ? null : savedBaseline.avatarSignedUrl),
      });
      setDisplayName(trimmedName);
      setAccentColor(trimmedColor);
      setUploadedAvatar([]);
      setRemovedExistingAvatar(false);
      setStatusMessage(dict.settings.profileSaved);
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="font-heading text-xl">
              {dict.settings.profileTitle}
            </CardTitle>
            <CardDescription>{dict.settings.profileDesc}</CardDescription>
          </div>
          <span
            className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background py-1 pr-3 pl-1.5 text-xs font-medium text-foreground"
            aria-label="Profile badge preview"
          >
            <ProfileAvatar
              name={previewName}
              avatarUrl={activeAvatarPreviewUrl}
              accentColor={previewColor}
              size="sm"
            />
            <span>{previewName}</span>
          </span>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-3 rounded-xl border border-border/80 bg-muted/20 p-4">
            <div className="flex flex-wrap items-center gap-4">
              <ProfileAvatar
                name={previewName}
                avatarUrl={activeAvatarPreviewUrl}
                accentColor={previewColor}
                size="lg"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-medium text-foreground">
                  {dict.settings.avatarLabel}
                </p>
                <p className="text-xs text-muted-foreground">
                  {dict.settings.avatarDesc}
                </p>
                {hasExistingAvatar && uploadedAvatar.length === 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRemovedExistingAvatar(true);
                      setStatusMessage(null);
                    }}
                    className="h-7 gap-1 px-2 text-xs text-destructive hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    <span>{dict.settings.removePhoto}</span>
                  </Button>
                ) : null}
              </div>
            </div>

            <PhotoUploader
              mode="avatar"
              value={uploadedAvatar}
              onChange={(items) => {
                setUploadedAvatar(items);
                if (items.length > 0) {
                  setRemovedExistingAvatar(true);
                }
                setStatusMessage(null);
              }}
              onUploadingChange={setIsUploadingAvatar}
              label={
                hasExistingAvatar && uploadedAvatar.length === 0
                  ? "Replace profile photo"
                  : "Upload profile photo"
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settings-display-name">
              {dict.settings.displayName}
            </Label>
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
              <span>{dict.settings.accentColor}</span>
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
            <Button
              type="submit"
              disabled={!hasChanges || isPending || isUploadingAvatar}
              className="gap-1.5"
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              <span>
                {isPending ? dict.settings.saving : dict.settings.saveProfile}
              </span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
