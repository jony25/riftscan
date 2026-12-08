import { en, type Strings } from './en';
import { es } from './es';

export type Language = 'en' | 'es';
export type { Strings };

const STRINGS: Record<Language, Strings> = { en, es };

/** BCP 47 locale used for number and currency formatting in each language. */
export const LOCALES: Record<Language, string> = { en: 'en-US', es: 'es-ES' };

/** `es`, `es-ES`, `es_419`… → Spanish; anything else → English. */
export function detectLanguage(locale: string | null | undefined): Language {
  return /^es(?:[-_]|$)/i.test(locale ?? '') ? 'es' : 'en';
}

function deviceLocale(): string | undefined {
  try {
    // Hermes resolves the default locale from the device settings.
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return undefined;
  }
}

/** App language, fixed at startup from the device language. */
export const language: Language = detectLanguage(deviceLocale());

/** UI copy in the app language. */
export const t: Strings = STRINGS[language];

export function stringsFor(lang: Language): Strings {
  return STRINGS[lang];
}
