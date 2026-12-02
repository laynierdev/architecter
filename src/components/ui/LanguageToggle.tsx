"use client";

import { useT } from "@/i18n/I18nProvider";
import { getLocale, getServerLocale, LOCALE_NAMES, LOCALES, setLocale, subscribeLocale } from "@/i18n/locale";
import { useSyncExternalStore } from "react";

/**
 * Switches the interface language. The choice is stored in this browser and applied to the
 * document's `lang` attribute, which assistive technology reads.
 */
export function LanguageToggle() {
  const t = useT();
  // Read from the store rather than from state, so the server render and the first client render
  // agree and the stored choice takes over on hydration.
  const locale = useSyncExternalStore(subscribeLocale, getLocale, getServerLocale);

  return (
    <div className="btn-group btn-group-sm ar-switch" role="group" aria-label={t("language.group")}>
      {LOCALES.map((option) => (
        <button
          key={option}
          type="button"
          className="btn text-uppercase"
          lang={option}
          aria-pressed={locale === option}
          title={LOCALE_NAMES[option]}
          onClick={() => setLocale(option)}
        >
          {option}
          <span className="visually-hidden"> — {LOCALE_NAMES[option]}</span>
        </button>
      ))}
    </div>
  );
}
