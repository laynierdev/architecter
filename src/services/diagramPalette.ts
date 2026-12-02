import type { ComponentKind } from "@/domain/types";

/**
 * The diagram colours as plain hex, for everything that cannot read a CSS variable: the SVG and
 * PNG exports, the printable document, the flow recording and React Flow's minimap.
 *
 * They mirror the `--kind-*` and `--pulse-*` tokens in src/styles/_app.scss, which are shared by
 * both themes. Exports are always drawn on a light background so a shared or printed diagram
 * looks the same for everyone, whatever theme the author was using.
 */

export const KIND_COLORS: Record<ComponentKind, string> = {
  client: "#5c6bc0",
  gateway: "#0f9d8a",
  service: "#2f7be5",
  database: "#d98a00",
  cache: "#d6455d",
  queue: "#8e5bd6",
  external: "#6b7385",
};

/** One letter per kind, drawn where the interface shows an icon (no font dependency). */
export const KIND_INITIALS: Record<ComponentKind, string> = {
  client: "C",
  gateway: "G",
  service: "S",
  database: "D",
  cache: "K",
  queue: "Q",
  external: "E",
};

export const DIAGRAM_PALETTE = {
  background: "#ffffff",
  nodeBackground: "#ffffff",
  ink: "#1d2433",
  muted: "#5f6879",
  border: "#e2e5ec",
  edge: "#9aa3b8",
  edgeAsync: "#a58ad6",
  pulseSync: "#ff8a1f",
  pulseAsync: "#b06cff",
} as const;

/** Lexend is the interface font; the fallbacks keep an exported file readable anywhere. */
export const DIAGRAM_FONT = "Lexend, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

const clampByte = (value: number): number => Math.min(255, Math.max(0, Math.round(value)));

const parseHex = (hex: string): [number, number, number] => {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.replace(/./g, (c) => c + c) : value;
  return [Number.parseInt(full.slice(0, 2), 16) || 0, Number.parseInt(full.slice(2, 4), 16) || 0, Number.parseInt(full.slice(4, 6), 16) || 0];
};

/** Mixes `amount` of `color` into `onto`, the way `color-mix()` does in the stylesheet. */
export function mixHex(color: string, onto: string, amount: number): string {
  const [r1, g1, b1] = parseHex(color);
  const [r2, g2, b2] = parseHex(onto);
  const mix = (a: number, b: number) => clampByte(a * amount + b * (1 - amount));
  return `#${[mix(r1, r2), mix(g1, g2), mix(b1, b2)].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}
