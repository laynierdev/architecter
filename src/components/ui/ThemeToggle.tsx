"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  applyResolvedTheme,
  getServerThemePreference,
  getThemePreference,
  setThemePreference,
  subscribeThemePreference,
  THEME_PREFERENCES,
  watchSystemTheme,
  type ThemePreference,
} from "@/services/theme";

const ICONS: Record<ThemePreference, string> = {
  system: "bi-circle-half",
  light: "bi-sun",
  dark: "bi-moon-stars",
};

const LABELS: Record<ThemePreference, string> = {
  system: "Follow the system theme",
  light: "Light theme",
  dark: "Dark theme",
};

/**
 * Chooses the colour theme. The theme itself is applied by public/theme.js before the first paint,
 * so this control only has to keep the stored preference and the document in agreement.
 */
export function ThemeToggle() {
  // The preference lives in localStorage, not in React state: the server renders the default and
  // the stored value takes over on hydration.
  const preference = useSyncExternalStore(subscribeThemePreference, getThemePreference, getServerThemePreference);

  // While "system" is selected, follow the operating system if it changes mid-session.
  useEffect(() => {
    if (preference !== "system") return;
    return watchSystemTheme((prefersDark) => applyResolvedTheme(prefersDark ? "dark" : "light"));
  }, [preference]);

  return (
    <div className="btn-group btn-group-sm ar-switch" role="group" aria-label="Colour theme">
      {THEME_PREFERENCES.map((option) => (
        <button key={option} type="button" className="btn" aria-pressed={preference === option} title={LABELS[option]} onClick={() => setThemePreference(option)}>
          <i className={`bi ${ICONS[option]}`} aria-hidden="true" />
          <span className="visually-hidden">{LABELS[option]}</span>
        </button>
      ))}
    </div>
  );
}
