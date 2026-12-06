"use client";

import { Languages } from "lucide-react";

import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n";

const LANGUAGE_OPTIONS: ReadonlyArray<{ value: Locale; label: string }> = [
  { value: "en", label: "English" },
  { value: "th", label: "ไทย" },
];

/**
 * Accessible segmented language selector switching between English (`en`) and Thai (`th`).
 */
export function LanguageToggle() {
  const { locale, setLocale } = useI18n();

  return (
    <div
      role="group"
      aria-label="Interface language"
      className="inline-flex flex-wrap items-center gap-2"
    >
      {LANGUAGE_OPTIONS.map(({ value, label }) => {
        const isActive = locale === value;
        return (
          <Button
            key={value}
            type="button"
            variant={isActive ? "default" : "outline"}
            size="sm"
            aria-pressed={isActive}
            onClick={() => setLocale(value)}
            className="gap-1.5"
          >
            <Languages className="size-3.5" aria-hidden="true" />
            <span>{label}</span>
          </Button>
        );
      })}
    </div>
  );
}
