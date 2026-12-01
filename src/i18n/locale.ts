/**
 * Which language the interface is in.
 *
 * The choice lives in localStorage, like the colour theme, and `public/theme.js` applies it to
 * the document's `lang` attribute before the first paint so assistive technology never announces
 * the wrong language. That script repeats the key and the detection rule because it runs before
 * any module loads; tests/i18n.test.ts keeps the two copies in agreement.
 */

/** Same `architecter:v1:` prefix the project repository uses. */
export const LOCALE_KEY = "architecter:v1:locale";

export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** Shown in the language switcher. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", es: "Español" };

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "es";
}

export function parseLocale(raw: string | null | undefined): Locale | undefined {
  return isLocale(raw) ? raw : undefined;
}

/** Picks a language from the browser's preferences. Anything we do not speak falls back to English. */
export function localeFromLanguages(languages: readonly string[]): Locale {
  for (const language of languages) {
    const tag = language.toLowerCase();
    if (tag === "es" || tag.startsWith("es-")) return "es";
    if (tag === "en" || tag.startsWith("en-")) return "en";
  }
  return DEFAULT_LOCALE;
}

function detect(): Locale {
  if (typeof navigator === "undefined") return DEFAULT_LOCALE;
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  return localeFromLanguages(languages.filter(Boolean));
}

/** The stored choice, or the browser's language the first time someone arrives. */
export function readLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  try {
    return parseLocale(window.localStorage.getItem(LOCALE_KEY)) ?? detect();
  } catch {
    return detect();
  }
}

function writeLocale(locale: Locale) {
  try {
    window.localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    // Storage can be blocked: the language still applies to this page.
  }
}

// An external store, so React reads it with useSyncExternalStore rather than copying it into
// state inside an effect.
const listeners = new Set<() => void>();
let cached: Locale | undefined;

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function getLocale(): Locale {
  if (cached === undefined) cached = readLocale();
  return cached;
}

/** The server cannot know the choice: it renders the default and React corrects it on hydration. */
export const getServerLocale = (): Locale => DEFAULT_LOCALE;

export function setLocale(locale: Locale) {
  cached = locale;
  writeLocale(locale);
  if (typeof document !== "undefined") document.documentElement.setAttribute("lang", locale);
  listeners.forEach((listener) => listener());
}
