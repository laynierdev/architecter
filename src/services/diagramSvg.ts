import type { ArchComponent, ComponentKind, Relationship } from "@/domain/types";
import { computeGeometry, type EdgeCurve, type NodeBox } from "./diagramGeometry";
import { DIAGRAM_FONT, DIAGRAM_PALETTE as P, KIND_COLORS, KIND_INITIALS, mixHex } from "./diagramPalette";

/**
 * Renders the architecture diagram as a standalone SVG document.
 *
 * Pure string building: no DOM, no React Flow, no screenshotting. That makes the export crisp at
 * any size, identical on every machine, and testable. The PNG export rasterises this same SVG,
 * and the printable document embeds it.
 *
 * Fonts are referenced, not embedded: the file names Lexend first and falls back to the reader's
 * system sans-serif, so text is never missing even though the file stays a few kilobytes.
 */

/** Every word the drawing contains, so an export follows the interface language. */
export interface DiagramLabels {
  kinds: Record<ComponentKind, string>;
  synchronous: string;
  asynchronous: string;
}

export const DEFAULT_DIAGRAM_LABELS: DiagramLabels = {
  kinds: { client: "Client", gateway: "Gateway", service: "Service", database: "Database", cache: "Cache", queue: "Message queue", external: "External service" },
  synchronous: "Synchronous",
  asynchronous: "Asynchronous",
};

export interface DiagramSvgOptions {
  /** Heading drawn above the diagram (usually the project name). */
  title?: string;
  /** Smaller line under the title (usually the tagline or the architecture style). */
  subtitle?: string;
  /** Small line at the bottom. The interface passes the attribution the licence asks for. */
  footer?: string;
  /** Draw the component-kind and connection-style key. On by default. */
  legend?: boolean;
  /** Message used when there is nothing to draw. */
  emptyMessage?: string;
}

const NODE_RADIUS = 9;
const ACCENT_WIDTH = 5;
const ICON_SIZE = 32;
const ICON_RADIUS = 8;
const ICON_GAP = 10;
const NODE_PAD = 12;

const TITLE_SIZE = 18;
const SUBTITLE_SIZE = 11;
const FOOTER_SIZE = 9;
const LEGEND_SIZE = 10;
const LEGEND_ROW_H = 18;
const LEGEND_SWATCH = 11;

/** Average glyph width as a fraction of the font size. Enough to fit and truncate text. */
const CHAR_RATIO = 0.53;
const CHAR_RATIO_BOLD = 0.57;

const estimateWidth = (text: string, fontSize: number, bold = false): number => text.length * fontSize * (bold ? CHAR_RATIO_BOLD : CHAR_RATIO);

/** XML-escapes text. Every string that reaches the output goes through this. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Shortens text to fit `maxWidth`, adding an ellipsis when it had to cut. */
export function fitText(text: string, maxWidth: number, fontSize: number, bold = false): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (estimateWidth(clean, fontSize, bold) <= maxWidth) return clean;
  const perChar = fontSize * (bold ? CHAR_RATIO_BOLD : CHAR_RATIO);
  const room = Math.max(1, Math.floor(maxWidth / perChar) - 1);
  return `${clean.slice(0, room).trimEnd()}…`;
}

const round = (n: number): string => (Math.round(n * 100) / 100).toString();

const curvePath = (edge: EdgeCurve): string =>
  `M ${round(edge.start.x)},${round(edge.start.y)} C ${round(edge.control1.x)},${round(edge.control1.y)} ${round(edge.control2.x)},${round(edge.control2.y)} ${round(edge.end.x)},${round(edge.end.y)}`;

const text = (value: string, x: number, y: number, attrs: Record<string, string | number>): string => {
  const rendered = Object.entries(attrs)
    .map(([key, v]) => `${key}="${v}"`)
    .join(" ");
  return `<text x="${round(x)}" y="${round(y)}" ${rendered}>${escapeXml(value)}</text>`;
};

interface LegendItem {
  label: string;
  /** A colour swatch (component kinds) or a line sample (connection styles). */
  sample: "swatch" | "line" | "dashed";
  color: string;
}

function legendItems(components: readonly ArchComponent[], relationships: readonly Relationship[], labels: DiagramLabels): LegendItem[] {
  const present: ComponentKind[] = (Object.keys(KIND_COLORS) as ComponentKind[]).filter((kind) => components.some((c) => c.kind === kind));
  const items: LegendItem[] = present.map((kind) => ({ label: labels.kinds[kind], sample: "swatch", color: KIND_COLORS[kind] }));
  if (relationships.some((r) => !r.async)) items.push({ label: labels.synchronous, sample: "line", color: P.edge });
  if (relationships.some((r) => r.async)) items.push({ label: labels.asynchronous, sample: "dashed", color: P.edgeAsync });
  return items;
}

/** Packs legend items into rows that fit the drawing width. */
function layoutLegend(items: LegendItem[], maxWidth: number): LegendItem[][] {
  const rows: LegendItem[][] = [];
  let row: LegendItem[] = [];
  let used = 0;
  for (const item of items) {
    const width = LEGEND_SWATCH + 6 + estimateWidth(item.label, LEGEND_SIZE) + 18;
    if (row.length > 0 && used + width > maxWidth) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(item);
    used += width;
  }
  if (row.length > 0) rows.push(row);
  return rows;
}

function renderNode(node: NodeBox, component: ArchComponent, index: number): string {
  const color = KIND_COLORS[component.kind];
  const clipId = `node-clip-${index}`;
  const iconX = node.x + NODE_PAD;
  const iconY = node.y + (node.height - ICON_SIZE) / 2;
  const textX = iconX + ICON_SIZE + ICON_GAP;
  const textWidth = node.x + node.width - NODE_PAD - textX;
  const centerY = node.y + node.height / 2;
  const name = fitText(component.name, textWidth, 11.5, true);
  const technology = fitText(component.technology, textWidth, 9);

  return [
    `<g>`,
    `<clipPath id="${clipId}"><rect x="${round(node.x)}" y="${round(node.y)}" width="${node.width}" height="${node.height}" rx="${NODE_RADIUS}"/></clipPath>`,
    `<g clip-path="url(#${clipId})">`,
    `<rect x="${round(node.x)}" y="${round(node.y)}" width="${node.width}" height="${node.height}" fill="${P.nodeBackground}"/>`,
    // The coloured bar on the left, square inside the clipped rounded corners, exactly as in the app.
    `<rect x="${round(node.x)}" y="${round(node.y)}" width="${ACCENT_WIDTH}" height="${node.height}" fill="${color}"/>`,
    `</g>`,
    // An assumption is drawn with a dashed outline, the same signal the interface uses.
    `<rect x="${round(node.x)}" y="${round(node.y)}" width="${node.width}" height="${node.height}" rx="${NODE_RADIUS}" fill="none" stroke="${color}" stroke-width="1.5"${
      component.provenance === "assumption" ? ' stroke-dasharray="5 4"' : ""
    }/>`,
    `<rect x="${round(iconX)}" y="${round(iconY)}" width="${ICON_SIZE}" height="${ICON_SIZE}" rx="${ICON_RADIUS}" fill="${mixHex(color, P.nodeBackground, 0.14)}"/>`,
    text(KIND_INITIALS[component.kind], iconX + ICON_SIZE / 2, iconY + ICON_SIZE / 2 + 4.5, {
      fill: color,
      "font-size": 13,
      "font-weight": 700,
      "text-anchor": "middle",
    }),
    name ? text(name, textX, centerY - 1, { fill: P.ink, "font-size": 11.5, "font-weight": 600 }) : "",
    technology ? text(technology, textX, centerY + 12, { fill: P.muted, "font-size": 9 }) : "",
    `</g>`,
  ].join("");
}

function renderEdge(edge: EdgeCurve): string {
  const color = edge.async ? P.edgeAsync : P.edge;
  const marker = edge.async ? "arrow-async" : "arrow-sync";
  const label = fitText(edge.label, 150, 8.5);
  const labelWidth = estimateWidth(label, 8.5) + 10;

  return [
    `<g>`,
    `<path d="${curvePath(edge)}" fill="none" stroke="${color}" stroke-width="1.8"${edge.async ? ' stroke-dasharray="7 5"' : ""} marker-end="url(#${marker})"/>`,
    label
      ? [
          `<rect x="${round(edge.labelAt.x - labelWidth / 2)}" y="${round(edge.labelAt.y - 7.5)}" width="${round(labelWidth)}" height="15" rx="4" fill="${P.background}" fill-opacity="0.94" stroke="${P.border}" stroke-width="0.8"/>`,
          text(label, edge.labelAt.x, edge.labelAt.y + 3, { fill: P.muted, "font-size": 8.5, "text-anchor": "middle" }),
        ].join("")
      : "",
    `</g>`,
  ].join("");
}

const marker = (id: string, color: string): string =>
  `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 9 5 L 0 9 z" fill="${color}"/></marker>`;

export function toDiagramSvg(
  components: readonly ArchComponent[],
  relationships: readonly Relationship[],
  options: DiagramSvgOptions = {},
  /** The words in the key, so an export follows the interface language. */
  labels: DiagramLabels = DEFAULT_DIAGRAM_LABELS,
): string {
  const { title, subtitle, footer, legend = true, emptyMessage = "This architecture has no components yet." } = options;
  const geometry = computeGeometry(components, relationships);
  const componentById = new Map(components.map((component) => [component.id, component]));

  const headerHeight = title ? 14 + TITLE_SIZE + (subtitle ? SUBTITLE_SIZE + 6 : 0) : 0;
  const items = legend ? legendItems(components, relationships, labels) : [];
  const legendRows = layoutLegend(items, Math.max(260, geometry.width - geometry.padding * 2));
  const legendHeight = legendRows.length > 0 ? legendRows.length * LEGEND_ROW_H + 8 : 0;
  const footerHeight = footer ? FOOTER_SIZE + 12 : 0;

  const bodyHeight = components.length === 0 ? 90 : geometry.height;
  const width = Math.max(geometry.width, 360);
  const height = headerHeight + bodyHeight + legendHeight + footerHeight;

  const header = title
    ? [
        text(fitText(title, width - geometry.padding * 2, TITLE_SIZE, true), geometry.padding, 14 + TITLE_SIZE * 0.82, {
          fill: P.ink,
          "font-size": TITLE_SIZE,
          "font-weight": 700,
        }),
        subtitle
          ? text(fitText(subtitle, width - geometry.padding * 2, SUBTITLE_SIZE), geometry.padding, 14 + TITLE_SIZE + SUBTITLE_SIZE * 0.9, {
              fill: P.muted,
              "font-size": SUBTITLE_SIZE,
            })
          : "",
      ].join("")
    : "";

  const body =
    components.length === 0
      ? text(emptyMessage, width / 2, headerHeight + 50, { fill: P.muted, "font-size": 12, "text-anchor": "middle" })
      : `<g transform="translate(0 ${round(headerHeight)})">${geometry.edges.map(renderEdge).join("")}${geometry.nodes
          .map((node, index) => {
            const component = componentById.get(node.id);
            return component ? renderNode(node, component, index) : "";
          })
          .join("")}</g>`;

  const legendTop = headerHeight + bodyHeight;
  const legendSvg = legendRows
    .map((row, rowIndex) => {
      let x = geometry.padding;
      const y = legendTop + rowIndex * LEGEND_ROW_H + LEGEND_ROW_H / 2;
      return row
        .map((item) => {
          const sample =
            item.sample === "swatch"
              ? `<rect x="${round(x)}" y="${round(y - LEGEND_SWATCH / 2)}" width="${LEGEND_SWATCH}" height="${LEGEND_SWATCH}" rx="3" fill="${item.color}"/>`
              : `<line x1="${round(x)}" y1="${round(y)}" x2="${round(x + LEGEND_SWATCH)}" y2="${round(y)}" stroke="${item.color}" stroke-width="2"${
                  item.sample === "dashed" ? ' stroke-dasharray="4 3"' : ""
                }/>`;
          const label = text(item.label, x + LEGEND_SWATCH + 6, y + 3.5, { fill: P.muted, "font-size": LEGEND_SIZE });
          x += LEGEND_SWATCH + 6 + estimateWidth(item.label, LEGEND_SIZE) + 18;
          return sample + label;
        })
        .join("");
    })
    .join("");

  const footerSvg = footer ? text(fitText(footer, width - geometry.padding * 2, FOOTER_SIZE), geometry.padding, height - 8, { fill: P.muted, "font-size": FOOTER_SIZE }) : "";

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${round(height)}" viewBox="0 0 ${width} ${round(height)}" font-family="${DIAGRAM_FONT}" role="img">`,
    title ? `<title>${escapeXml(title)}</title>` : "",
    `<defs>${marker("arrow-sync", P.edge)}${marker("arrow-async", P.edgeAsync)}</defs>`,
    `<rect width="100%" height="100%" fill="${P.background}"/>`,
    header,
    body,
    legendSvg,
    footerSvg,
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n");
}
