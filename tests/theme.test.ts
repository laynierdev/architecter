import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyResolvedTheme, parseThemePreference, resolveTheme, THEME_KEY, THEME_PREFERENCES } from "@/services/theme";

const THEME_SCRIPT = readFileSync(path.resolve(import.meta.dirname, "..", "public", "theme.js"), "utf8");

describe("theme preference", () => {
  it("falls back to following the system for anything unknown", () => {
    for (const raw of [null, undefined, "", "Dark", "sepia", "0"]) {
      expect(parseThemePreference(raw)).toBe("system");
    }
  });

  it("keeps the three supported values", () => {
    for (const value of THEME_PREFERENCES) expect(parseThemePreference(value)).toBe(value);
  });

  it("resolves an explicit choice regardless of the system setting", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("dark", true)).toBe("dark");
  });

  it("follows the system only for the system preference", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("writes both theme attributes, for our own tokens and for Bootstrap", () => {
    const attributes: Record<string, string> = {};
    const root = { setAttribute: (key: string, value: string) => void (attributes[key] = value) } as unknown as HTMLElement;

    applyResolvedTheme("dark", root);
    expect(attributes).toEqual({ "data-theme": "dark", "data-bs-theme": "dark" });

    applyResolvedTheme("light", root);
    expect(attributes).toEqual({ "data-theme": "light", "data-bs-theme": "light" });
  });

  it("does nothing without a document (server rendering)", () => {
    expect(() => applyResolvedTheme("dark", null)).not.toThrow();
  });
});

// public/theme.js must stay a standalone copy of these rules: it runs before any module loads.
describe("the pre-paint script agrees with the module", () => {
  it("reads the same storage key", () => {
    expect(THEME_SCRIPT).toContain(THEME_KEY);
  });

  it("applies the same attributes and resolution rule", () => {
    expect(THEME_SCRIPT).toContain("data-theme");
    expect(THEME_SCRIPT).toContain("data-bs-theme");
    expect(THEME_SCRIPT).toContain("(prefers-color-scheme: dark)");
  });

  it("tolerates blocked storage", () => {
    expect(THEME_SCRIPT).toMatch(/try\s*\{/);
  });

  it("stays small enough to be a blocking script", () => {
    expect(THEME_SCRIPT.length).toBeLessThan(2_000);
  });
});
