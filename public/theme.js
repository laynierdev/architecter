/*
 * Applies the stored colour theme and language before the first paint, so the page never flashes
 * the wrong theme and assistive technology never reads the wrong language.
 *
 * This file is deliberately tiny, dependency-free and served from the same origin (the Content
 * Security Policy allows no inline scripts). It duplicates the storage keys and the resolution
 * rules of src/services/theme.ts and src/i18n/locale.ts; tests/theme.test.ts keeps them in sync.
 */
(function () {
  var root = document.documentElement;

  var preference = "system";
  try {
    var storedTheme = window.localStorage.getItem("architecter:v1:theme");
    if (storedTheme === "light" || storedTheme === "dark" || storedTheme === "system") preference = storedTheme;
  } catch {
    // Storage can be blocked in a private window: fall back to following the system.
  }

  var prefersDark = !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  var theme = preference === "dark" || (preference === "system" && prefersDark) ? "dark" : "light";

  root.setAttribute("data-theme", theme);
  root.setAttribute("data-bs-theme", theme);

  var locale = "";
  try {
    var storedLocale = window.localStorage.getItem("architecter:v1:locale");
    if (storedLocale === "en" || storedLocale === "es") locale = storedLocale;
  } catch {
    // Same as above: fall through to the browser's own languages.
  }
  if (!locale) {
    var languages = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""]);
    for (var i = 0; i < languages.length && !locale; i++) {
      var tag = String(languages[i] || "").toLowerCase();
      if (tag === "es" || tag.indexOf("es-") === 0) locale = "es";
      else if (tag === "en" || tag.indexOf("en-") === 0) locale = "en";
    }
  }
  root.setAttribute("lang", locale || "en");
})();
