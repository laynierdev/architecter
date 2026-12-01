import type { ArchComponent, Relationship } from "@/domain/types";
import { computeLayout, NODE_HEIGHT, NODE_WIDTH } from "./diagramLayout";

/**
 * Turns the architecture graph into plain coordinates: node boxes and cubic bezier curves.
 *
 * It exists so that the three things that draw the diagram outside React Flow — the SVG export,
 * the printable document and the flow recording — all agree with what is on screen. The curves
 * reproduce React Flow's own left-to-right bezier (same curvature and the same midpoint formula),
 * so an exported diagram is not subtly different from the one the user approved.
 *
 * Pure: no DOM, no React. Coordinates are normalised so the content starts at `padding`.
 */

export interface Point {
  x: number;
  y: number;
}

export interface NodeBox {
  id: string;
  /** Top-left corner. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EdgeCurve {
  id: string;
  source: string;
  target: string;
  label: string;
  protocol: string;
  async: boolean;
  /** Cubic bezier: start, two control points, end. */
  start: Point;
  control1: Point;
  control2: Point;
  end: Point;
  /** Where the label sits: the curve's midpoint, as React Flow computes it. */
  labelAt: Point;
  /** Total curve length, approximated by sampling. Used to time the flow pulse. */
  length: number;
}

export interface DiagramGeometry {
  width: number;
  height: number;
  padding: number;
  nodes: NodeBox[];
  edges: EdgeCurve[];
  byId: Record<string, NodeBox>;
}

export interface GeometryOptions {
  /** Empty space kept around the drawing. */
  padding?: number;
}

/** React Flow's default bezier curvature. */
const CURVATURE = 0.25;

/**
 * React Flow's control-point offset: half the distance when the target is ahead of the source,
 * and a square-root curve when the edge has to double back.
 */
function controlOffset(distance: number): number {
  return distance >= 0 ? 0.5 * distance : CURVATURE * 25 * Math.sqrt(-distance);
}

const pointOnCubic = (a: Point, b: Point, c: Point, d: Point, t: number): Point => {
  const u = 1 - t;
  const w0 = u * u * u;
  const w1 = 3 * u * u * t;
  const w2 = 3 * u * t * t;
  const w3 = t * t * t;
  return {
    x: w0 * a.x + w1 * b.x + w2 * c.x + w3 * d.x,
    y: w0 * a.y + w1 * b.y + w2 * c.y + w3 * d.y,
  };
};

/** Point at a fraction of the curve's parameter (not of its arc length: good enough for a pulse). */
export const pointOnCurve = (edge: EdgeCurve, t: number): Point =>
  pointOnCubic(edge.start, edge.control1, edge.control2, edge.end, Math.min(1, Math.max(0, t)));

const SAMPLES = 24;

function curveLength(a: Point, b: Point, c: Point, d: Point): number {
  let total = 0;
  let previous = a;
  for (let i = 1; i <= SAMPLES; i++) {
    const current = pointOnCubic(a, b, c, d, i / SAMPLES);
    total += Math.hypot(current.x - previous.x, current.y - previous.y);
    previous = current;
  }
  return total;
}

export function computeGeometry(
  components: readonly ArchComponent[],
  relationships: readonly Relationship[],
  options: GeometryOptions = {},
): DiagramGeometry {
  const padding = options.padding ?? 32;

  // computeLayout wants mutable arrays; it never modifies them.
  const positions = computeLayout([...components], [...relationships]);

  const raw = components.map((component) => {
    const position = positions[component.id] ?? { x: 0, y: 0 };
    return { id: component.id, x: position.x, y: position.y, width: NODE_WIDTH, height: NODE_HEIGHT };
  });

  if (raw.length === 0) {
    return { width: padding * 2, height: padding * 2, padding, nodes: [], edges: [], byId: {} };
  }

  const rawById: Record<string, NodeBox> = {};
  raw.forEach((node) => void (rawById[node.id] = node));

  // Only connections between components that exist can be drawn.
  const drawable = relationships.filter((r) => rawById[r.source] && rawById[r.target]);

  const rawCurves = drawable.map((relationship) => {
    const source = rawById[relationship.source] as NodeBox;
    const target = rawById[relationship.target] as NodeBox;
    // Handles sit mid-height on the right of the source and the left of the target, exactly as
    // DiagramCanvas declares them.
    const start: Point = { x: source.x + source.width, y: source.y + source.height / 2 };
    const end: Point = { x: target.x, y: target.y + target.height / 2 };
    // Both control points use the same signed distance, which is what makes React Flow's curve
    // symmetric going forward and loop outwards when a connection has to double back.
    const reach = controlOffset(end.x - start.x);
    const control1: Point = { x: start.x + reach, y: start.y };
    const control2: Point = { x: end.x - reach, y: end.y };
    return { relationship, start, control1, control2, end };
  });

  const xs = [
    ...raw.flatMap((n) => [n.x, n.x + n.width]),
    // A bezier stays inside the hull of its control points, so these bound the curves too.
    ...rawCurves.flatMap((c) => [c.start.x, c.control1.x, c.control2.x, c.end.x]),
  ];
  const ys = [...raw.flatMap((n) => [n.y, n.y + n.height]), ...rawCurves.flatMap((c) => [c.start.y, c.control1.y, c.control2.y, c.end.y])];

  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const shiftX = padding - minX;
  const shiftY = padding - minY;
  const move = (point: Point): Point => ({ x: point.x + shiftX, y: point.y + shiftY });

  const nodes = raw.map((node) => ({ ...node, x: node.x + shiftX, y: node.y + shiftY }));
  const byId: Record<string, NodeBox> = {};
  nodes.forEach((node) => void (byId[node.id] = node));

  const edges: EdgeCurve[] = rawCurves.map(({ relationship, start, control1, control2, end }) => {
    const a = move(start);
    const b = move(control1);
    const c = move(control2);
    const d = move(end);
    return {
      id: relationship.id,
      source: relationship.source,
      target: relationship.target,
      label: relationship.label,
      protocol: relationship.protocol,
      async: relationship.async,
      start: a,
      control1: b,
      control2: c,
      end: d,
      // The cubic at t = 0.5, which is the formula React Flow uses to place edge labels.
      labelAt: { x: 0.125 * a.x + 0.375 * b.x + 0.375 * c.x + 0.125 * d.x, y: 0.125 * a.y + 0.375 * b.y + 0.375 * c.y + 0.125 * d.y },
      length: curveLength(a, b, c, d),
    };
  });

  return {
    width: Math.ceil(Math.max(...xs) - minX + padding * 2),
    height: Math.ceil(Math.max(...ys) - minY + padding * 2),
    padding,
    nodes,
    edges,
    byId,
  };
}
