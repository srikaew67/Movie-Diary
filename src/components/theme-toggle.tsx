"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";

type ThemeOption = {
  value: "light" | "dark" | "system";
  labelKey: "light" | "dark" | "system";
  icon: LucideIcon;
};

const THEME_OPTIONS: readonly ThemeOption[] = [
  { value: "light", labelKey: "light", icon: Sun },
  { value: "dark", labelKey: "dark", icon: Moon },
  { value: "system", labelKey: "system", icon: Monitor },
];

const emptySubscribe = () => () => {};

/**
 * Accessible segmented theme selector allowing Light, Dark, or System appearance.
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { dict } = useI18n();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const activeTheme = mounted ? (theme ?? "system") : undefined;

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex flex-wrap items-center gap-2"
    >
      {THEME_OPTIONS.map(({ value, labelKey, icon: Icon }) => {
        const isActive = mounted && activeTheme === value;
        return (
          <Button
            key={value}
            type="button"
            variant={isActive ? "default" : "outline"}
            size="sm"
            aria-pressed={isActive}
            onClick={() => setTheme(value)}
            className="gap-2"
          >
            <Icon className="size-4" aria-hidden="true" />
            <span>{dict.settings[labelKey]}</span>
          </Button>
        );
      })}
    </div>
  );
}
