"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  getDictionary,
  type Dictionary,
  type Locale,
} from "@/lib/i18n";

export interface I18nContextValue {
  locale: Locale;
  dict: Dictionary;
  setLocale: (nextLocale: Locale) => void;
}

const I18nContext = React.createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  dict: getDictionary(DEFAULT_LOCALE),
  setLocale: () => {},
});

export interface I18nProviderProps {
  initialLocale?: Locale;
  children: React.ReactNode;
}

/**
 * Provides the active `"en" | "th"` dictionary to Client Components and persists
 * locale switches into a cookie before refreshing Server Component trees.
 */
export function I18nProvider({
  initialLocale = DEFAULT_LOCALE,
  children,
}: I18nProviderProps) {
  const router = useRouter();
  const [prevInitialLocale, setPrevInitialLocale] =
    React.useState<Locale>(initialLocale);
  const [locale, setLocaleState] = React.useState<Locale>(initialLocale);

  if (initialLocale !== prevInitialLocale) {
    setPrevInitialLocale(initialLocale);
    setLocaleState(initialLocale);
  }

  const setLocale = React.useCallback(
    (nextLocale: Locale) => {
      setLocaleState(nextLocale);
      if (typeof document !== "undefined") {
        document.cookie = `${LOCALE_COOKIE_NAME}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
      }
      router.refresh();
    },
    [router],
  );

  const value = React.useMemo<I18nContextValue>(
    () => ({
      locale,
      dict: getDictionary(locale),
      setLocale,
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * Accesses the active locale, translated dictionary, and locale setter.
 * Defaults cleanly to `"en"` when rendered standalone in unit tests.
 */
export function useI18n(): I18nContextValue {
  return React.useContext(I18nContext);
}
