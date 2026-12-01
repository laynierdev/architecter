import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { requestedLanguage } from "@/ai/server/handler";
import { LANGUAGE_HEADER } from "@/ai/tasks";
import { DEFAULT_PROMPT_LANGUAGE, SYSTEM_PROMPT, systemPrompt } from "@/ai/llm/prompts";
import { createTranslate } from "@/i18n/I18nProvider";
import { DEFAULT_LOCALE, LOCALES, localeFromLanguages, LOCALE_KEY, parseLocale } from "@/i18n/locale";
import { MESSAGES, type MessageKey } from "@/i18n/messages";

const THEME_SCRIPT = readFileSync(path.resolve(import.meta.dirname, "..", "public", "theme.js"), "utf8");
const keys = Object.keys(MESSAGES.en) as MessageKey[];
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("the dictionaries", () => {
  it("covers both languages with the same keys", () => {
    for (const locale of LOCALES) expect(Object.keys(MESSAGES[locale]).sort()).toEqual([...keys].sort());
  });

  it("has no empty or untrimmed string", () => {
    for (const locale of LOCALES) {
      const bad = keys.filter((key) => {
        const value = MESSAGES[locale][key];
        return value.length === 0 || (value !== value.trim() && !value.startsWith(" ") && !value.endsWith(" "));
      });
      expect(bad).toEqual([]);
    }
  });

  it("uses the same placeholders in every language, so nothing interpolates into a gap", () => {
    const mismatched = keys.filter((key) => placeholders(MESSAGES.en[key]).join() !== placeholders(MESSAGES.es[key]).join());
    expect(mismatched).toEqual([]);
  });

  it("is actually translated, not a copy of the English", () => {
    // A few values are legitimately identical (product names, "Cache"); most must differ.
    const identical = keys.filter((key) => MESSAGES.en[key] === MESSAGES.es[key]);
    expect(identical.length).toBeLessThan(keys.length * 0.1);
  });

  it("writes Spanish without regional vocabulary for the words we control", () => {
    expect(MESSAGES.es["common.cancel"]).toBe("Cancelar");
    expect(MESSAGES.es["nav.architecture"]).toBe("Arquitectura");
    expect(MESSAGES.es["topbar.newProject"]).toBe("Nuevo proyecto");
  });
});

describe("translating", () => {
  it("returns the string for the chosen language", () => {
    expect(createTranslate("en")("common.cancel")).toBe("Cancel");
    expect(createTranslate("es")("common.cancel")).toBe("Cancelar");
  });

  it("fills placeholders", () => {
    expect(createTranslate("en")("projects.components", { count: 4 })).toBe("4 components");
    expect(createTranslate("es")("projects.components", { count: 4 })).toBe("4 componentes");
  });

  it("leaves a placeholder alone when no value is given, rather than printing undefined", () => {
    expect(createTranslate("en")("projects.components", {})).toBe("{count} components");
    expect(createTranslate("en")("projects.components")).toBe("{count} components");
  });

  it("ignores values that the string does not use", () => {
    expect(createTranslate("en")("common.cancel", { nothing: "x" })).toBe("Cancel");
  });
});

describe("choosing a language", () => {
  it("keeps a stored choice and ignores anything else", () => {
    expect(parseLocale("es")).toBe("es");
    expect(parseLocale("en")).toBe("en");
    for (const raw of [null, undefined, "", "fr", "ES"]) expect(parseLocale(raw)).toBeUndefined();
  });

  it("follows the browser's preferences, including regional tags", () => {
    expect(localeFromLanguages(["es-MX", "en-US"])).toBe("es");
    expect(localeFromLanguages(["en-GB"])).toBe("en");
    expect(localeFromLanguages(["ES"])).toBe("es");
  });

  it("falls back to English for languages we do not speak", () => {
    expect(localeFromLanguages(["fr-FR", "de"])).toBe(DEFAULT_LOCALE);
    expect(localeFromLanguages([])).toBe(DEFAULT_LOCALE);
  });
});

// public/theme.js applies the language before the first paint, so it repeats these rules.
describe("the pre-paint script agrees about the language", () => {
  it("reads the same storage key", () => {
    expect(THEME_SCRIPT).toContain(LOCALE_KEY);
  });

  it("knows the same languages and sets the lang attribute", () => {
    expect(THEME_SCRIPT).toContain('"es"');
    expect(THEME_SCRIPT).toContain('"en"');
    expect(THEME_SCRIPT).toContain('setAttribute("lang"');
  });
});

describe("the language reaches the model", () => {
  it("asks the model to answer in the requested language", () => {
    expect(systemPrompt("Spanish")).toContain("Write in clear Spanish");
    expect(systemPrompt("English")).toContain("Write in clear English");
    expect(SYSTEM_PROMPT).toBe(systemPrompt(DEFAULT_PROMPT_LANGUAGE));
  });

  it("reads the language from the request header", () => {
    const withHeader = (value: string) => new Request("http://x", { headers: { [LANGUAGE_HEADER]: value } });
    expect(requestedLanguage(withHeader("Spanish"))).toBe("Spanish");
    expect(requestedLanguage(withHeader("spanish"))).toBe("Spanish");
    expect(requestedLanguage(withHeader("English"))).toBe("English");
  });

  it("falls back to English for a missing or unexpected header, which is untrusted input", () => {
    expect(requestedLanguage(new Request("http://x"))).toBe("English");
    for (const value of ["", "klingon", "<script>", "es"]) {
      expect(requestedLanguage(new Request("http://x", { headers: { [LANGUAGE_HEADER]: value } }))).toBe("English");
    }
  });
});
