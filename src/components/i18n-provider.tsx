"use client";

import * as React from "react";

import {
  DEFAULT_LOCALE,
  getDictionary,
  type Dictionary,
  type Locale,
} from "@/lib/i18n";

export interface I18nContextValue {
  locale: Locale;
  dict: Dictionary;
  setLocale: (nextLocale: Locale) => void;
}

const ENGLISH_VALUE: I18nContextValue = {
  locale: DEFAULT_LOCALE,
  dict: getDictionary(DEFAULT_LOCALE),
  setLocale: () => {},
};

const I18nContext = React.createContext<I18nContextValue>(ENGLISH_VALUE);

export interface I18nProviderProps {
  initialLocale?: Locale;
  children: React.ReactNode;
}

/**
 * Provides the English dictionary and locale context to Client Components.
 */
export function I18nProvider({ children }: I18nProviderProps) {
  return (
    <I18nContext.Provider value={ENGLISH_VALUE}>{children}</I18nContext.Provider>
  );
}

/**
 * Accesses the active locale and English UI dictionary.
 */
export function useI18n(): I18nContextValue {
  return React.useContext(I18nContext);
}
