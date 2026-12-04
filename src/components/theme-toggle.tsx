"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

type ThemeOption = {
  value: "light" | "dark" | "system";
  label: string;
  icon: LucideIcon;
};

const THEME_OPTIONS: readonly ThemeOption[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

const emptySubscribe = () => () => {};

/**
 * Accessible segmented theme selector allowing Light, Dark, or System appearance.
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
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
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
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
            <span>{label}</span>
          </Button>
        );
      })}
    </div>
  );
}
