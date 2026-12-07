import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n";

/**
 * Returns the active UI locale (`"en"`).
 */
export async function getServerLocale(): Promise<Locale> {
  return DEFAULT_LOCALE;
}
