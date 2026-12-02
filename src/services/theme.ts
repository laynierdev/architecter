/**
 * Colour theme preference.
 *
 * The resolved theme is written to two attributes on <html>: `data-theme` drives this project's
 * own tokens and `data-bs-theme` drives Bootstrap 5.3's built-in dark palette. Both are applied
 * by `public/theme.js` before the first paint, so there is no flash of the wrong theme; this
 * module keeps the preference in sync afterwards.
 *
 * `public/theme.js` repeats the key and the resolution rule because it must run before any
 * module is loaded. A test keeps the two copies in agreement.
 */

/** Same `architecter:v1:` prefix the project repository uses, so all our keys sit together. */
export const THEME_KEY = "architecter:v1:theme";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

/** Offered in this order in the interface. */
export const THEME_PREFERENCES: readonly ThemePreference[] = ["system", "light", "dark"];

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

/** Anything unreadable or unknown falls back to following the operating system. */
export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  return isThemePreference(raw) ? raw : "system";
}

export function resolveTheme(preference: ThemePreference, prefersDark: boolean): ResolvedTheme {
  if (preference === "system") return prefersDark ? "dark" : "light";
  return preference;
}

const DARK_QUERY = "(prefers-color-scheme: dark)";

/** False where `matchMedia` is unavailable (older browsers, some test environments). */
export function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches;
}

/** Calls back whenever the operating system switches between light and dark. */
export function watchSystemTheme(onChange: (prefersDark: boolean) => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(DARK_QUERY);
  const listener = (event: MediaQueryListEvent) => onChange(event.matches);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** Writes the resolved theme onto the document element. Safe to call on every change. */
export function applyResolvedTheme(theme: ResolvedTheme, root: HTMLElement | null = typeof document === "undefined" ? null : document.documentElement) {
  if (!root) return;
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-bs-theme", theme);
}

/** Reads the stored preference. Storage can be blocked (private windows), which is not an error. */
export function readThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_KEY));
  } catch {
    return "system";
  }
}

/** Stores the preference. A blocked storage only means the choice is not remembered. */
export function writeThemePreference(preference: ThemePreference) {
  try {
    window.localStorage.setItem(THEME_KEY, preference);
  } catch {
    // Nothing to do: the theme still applies to this page.
  }
}

// An external store, so React can read the preference with useSyncExternalStore instead of
// copying it into state inside an effect (which would cause a cascading render).
const listeners = new Set<() => void>();
let cached: ThemePreference | undefined;

export function subscribeThemePreference(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Cached, so the snapshot is stable between notifications and renders never hit storage twice. */
export function getThemePreference(): ThemePreference {
  if (cached === undefined) cached = readThemePreference();
  return cached;
}

/** The server has no storage: it renders the default, and React corrects it on hydration. */
export const getServerThemePreference = (): ThemePreference => "system";

/** Single entry point for a change: stores it, applies it to the document and notifies readers. */
export function setThemePreference(preference: ThemePreference) {
  cached = preference;
  writeThemePreference(preference);
  applyResolvedTheme(resolveTheme(preference, systemPrefersDark()));
  listeners.forEach((listener) => listener());
}
