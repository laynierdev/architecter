"use client";

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { getLocale, getServerLocale, subscribeLocale, type Locale } from "./locale";
import { MESSAGES, type MessageKey } from "./messages";

/**
 * Translation for the interface.
 *
 * Deliberately tiny and dependency-free: the dictionaries are plain objects typed from the
 * English one, so a missing Spanish string is a compile error rather than a surprise at runtime.
 * The language is read from an external store, which keeps the server render and the first
 * client render in agreement.
 *
 * What is *not* translated: the text an AI produces, the demo project's own content, and the
 * browser tab's title. The language is sent with every AI request so a real model answers in it;
 * the built-in mock composes English text from fixed rules, and the interface labels it as a
 * mock. The tab title comes from Next's metadata, which is re-applied after hydration and so
 * cannot be overridden from here without duplicating the <title> element.
 */

export type Translate = (key: MessageKey, values?: Record<string, string | number>) => string;

interface I18n {
  locale: Locale;
  t: Translate;
}

const INTERPOLATION = /\{(\w+)\}/g;

export function createTranslate(locale: Locale): Translate {
  const dictionary = MESSAGES[locale];
  return (key, values) => {
    const template = dictionary[key];
    if (!values) return template;
    return template.replace(INTERPOLATION, (match, name: string) => {
      const value = values[name];
      return value === undefined ? match : String(value);
    });
  };
}

const I18nContext = createContext<I18n>({ locale: "en", t: createTranslate("en") });

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, getServerLocale);
  const value = useMemo(() => ({ locale, t: createTranslate(locale) }), [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** The translate function. Components call `const t = useT()` and then `t("some.key")`. */
export function useT(): Translate {
  return useContext(I18nContext).t;
}

export function useLocale(): Locale {
  return useContext(I18nContext).locale;
}
