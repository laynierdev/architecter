import { describe, expect, it } from "vitest";
import { addComponent, addRelationship } from "@/domain/architecture";
import { createProject } from "@/domain/project";
import { computeGeometry, pointOnCurve } from "@/services/diagramGeometry";
import { NODE_HEIGHT, NODE_WIDTH } from "@/services/diagramLayout";
import { mixHex } from "@/services/diagramPalette";
import { escapeXml, fitText, toDiagramSvg } from "@/services/diagramSvg";
import { frameAt, LEAD_MS, recordingExtension, TAIL_MS } from "@/services/flowRecording";
import { component, smallProject } from "./helpers";

const PADDING = 32;

describe("diagram geometry", () => {
  it("places one box per component at the layout size", () => {
    const project = smallProject();
    const geometry = computeGeometry(project.components, project.relationships);

    expect(geometry.nodes).toHaveLength(4);
    for (const node of geometry.nodes) {
      expect(node.width).toBe(NODE_WIDTH);
      expect(node.height).toBe(NODE_HEIGHT);
    }
    expect(Object.keys(geometry.byId).sort()).toEqual(["api", "cache", "db", "web"]);
  });

  it("normalises the drawing so nothing sits outside the padding", () => {
    const project = smallProject();
    const geometry = computeGeometry(project.components, project.relationships, { padding: PADDING });

    const left = Math.min(...geometry.nodes.map((n) => n.x), ...geometry.edges.map((e) => e.start.x));
    const top = Math.min(...geometry.nodes.map((n) => n.y), ...geometry.edges.map((e) => e.start.y));
    expect(left).toBeGreaterThanOrEqual(PADDING - 0.01);
    expect(top).toBeGreaterThanOrEqual(PADDING - 0.01);

    for (const node of geometry.nodes) {
      expect(node.x + node.width).toBeLessThanOrEqual(geometry.width - PADDING + 0.01);
      expect(node.y + node.height).toBeLessThanOrEqual(geometry.height - PADDING + 0.01);
    }
  });

  it("starts each connection at the right of the source and ends at the left of the target", () => {
    const project = smallProject();
    const geometry = computeGeometry(project.components, project.relationships);
    const edge = geometry.edges.find((e) => e.id === "r2");
    const api = geometry.byId.api;
    const db = geometry.byId.db;

    expect(edge).toBeDefined();
    expect(api).toBeDefined();
    expect(db).toBeDefined();
    expect(edge?.start).toEqual({ x: (api?.x ?? 0) + NODE_WIDTH, y: (api?.y ?? 0) + NODE_HEIGHT / 2 });
    expect(edge?.end).toEqual({ x: db?.x, y: (db?.y ?? 0) + NODE_HEIGHT / 2 });
  });

  it("uses React Flow's control points, so an export matches the screen", () => {
    const project = smallProject();
    const geometry = computeGeometry(project.components, project.relationships);
    const edge = geometry.edges[0];
    expect(edge).toBeDefined();
    if (!edge) return;

    const distance = edge.end.x - edge.start.x;
    // Forward connections: half the horizontal distance, mirrored on both sides.
    expect(distance).toBeGreaterThan(0);
    expect(edge.control1.x).toBeCloseTo(edge.start.x + 0.5 * distance, 6);
    expect(edge.control2.x).toBeCloseTo(edge.end.x - 0.5 * distance, 6);
    // Control points keep the handle's height, which is what makes the curve leave horizontally.
    expect(edge.control1.y).toBe(edge.start.y);
    expect(edge.control2.y).toBe(edge.end.y);
  });

  it("loops outwards when a connection doubles back", () => {
    let project = createProject({ name: "Loop", description: "A connection that goes backwards." });
    project = addComponent(project, component("First"), "a");
    project = addComponent(project, component("Second"), "b");
    project = addRelationship(project, { source: "a", target: "b", protocol: "HTTP", label: "calls", async: false }, "forward");
    project = addRelationship(project, { source: "b", target: "a", protocol: "HTTP", label: "answers", async: false }, "back");

    const geometry = computeGeometry(project.components, project.relationships);
    const back = geometry.edges.find((e) => e.id === "back");
    expect(back).toBeDefined();
    if (!back) return;

    // The target is behind the source, so each control point reaches away from its own handle.
    expect(back.end.x).toBeLessThan(back.start.x);
    expect(back.control1.x).toBeGreaterThan(back.start.x);
    expect(back.control2.x).toBeLessThan(back.end.x);
  });

  it("ignores connections whose endpoints are not in the drawing", () => {
    const project = smallProject();
    const geometry = computeGeometry(
      project.components.filter((c) => c.id !== "db"),
      project.relationships,
    );
    expect(geometry.edges.map((e) => e.id).sort()).toEqual(["r1", "r3"]);
  });

  it("walks a curve from its start to its end", () => {
    const project = smallProject();
    const edge = computeGeometry(project.components, project.relationships).edges[0];
    expect(edge).toBeDefined();
    if (!edge) return;

    expect(pointOnCurve(edge, 0)).toEqual(edge.start);
    expect(pointOnCurve(edge, 1)).toEqual(edge.end);
    // Out-of-range values are clamped rather than extrapolated off the canvas.
    expect(pointOnCurve(edge, -1)).toEqual(edge.start);
    expect(pointOnCurve(edge, 2)).toEqual(edge.end);
    // A curve is at least as long as the straight line between its ends.
    expect(edge.length).toBeGreaterThanOrEqual(Math.hypot(edge.end.x - edge.start.x, edge.end.y - edge.start.y) - 0.01);
  });

  it("returns an empty drawing for an architecture with no components", () => {
    const geometry = computeGeometry([], [], { padding: 20 });
    expect(geometry.nodes).toEqual([]);
    expect(geometry.edges).toEqual([]);
    expect(geometry.width).toBe(40);
  });
});

describe("text helpers", () => {
  it("escapes everything XML treats specially", () => {
    expect(escapeXml(`Orders & "Payments" <script> 'x'`)).toBe("Orders &amp; &quot;Payments&quot; &lt;script&gt; &apos;x&apos;");
  });

  it("leaves text that fits untouched and collapses whitespace", () => {
    expect(fitText("Order Service", 200, 11)).toBe("Order Service");
    expect(fitText("  Order   Service\n", 200, 11)).toBe("Order Service");
    expect(fitText("", 200, 11)).toBe("");
  });

  it("cuts text that does not fit and marks the cut", () => {
    const cut = fitText("A component with a very long descriptive name", 60, 11);
    expect(cut.endsWith("…")).toBe(true);
    expect(cut.length).toBeLessThan("A component with a very long descriptive name".length);
  });
});

describe("colour mixing", () => {
  it("matches the stylesheet's color-mix at the ends and the middle", () => {
    expect(mixHex("#ff0000", "#ffffff", 1)).toBe("#ff0000");
    expect(mixHex("#ff0000", "#ffffff", 0)).toBe("#ffffff");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  it("accepts short hex notation", () => {
    expect(mixHex("#fff", "#000", 1)).toBe("#ffffff");
  });
});

describe("diagram SVG", () => {
  const project = smallProject();

  it("produces a standalone SVG document", () => {
    const svg = toDiagramSvg(project.components, project.relationships);
    expect(svg.startsWith("<svg xmlns=")).toBe(true);
    expect(svg.trimEnd().endsWith("</svg>")).toBe(true);
    expect(svg).toContain('viewBox="0 0 ');
    // Every opened tag is closed: a mismatch would make the file unreadable.
    const open = (svg.match(/<g[\s>]/g) ?? []).length;
    const close = (svg.match(/<\/g>/g) ?? []).length;
    expect(open).toBe(close);
  });

  it("draws every component and connection", () => {
    const svg = toDiagramSvg(project.components, project.relationships);
    for (const name of ["Web", "API", "DB", "Cache"]) expect(svg).toContain(`>${name}<`);
    // Only the cubic curves, not the two arrowhead markers in <defs>.
    expect((svg.match(/<path d="M [\d.,]+ C /g) ?? []).length).toBe(project.relationships.length);
    expect(svg).toContain(">reads<");
  });

  it("escapes names, so a project can never inject markup into the file", () => {
    let hostile = createProject({ name: "Hostile", description: "A project with markup in a name." });
    hostile = addComponent(hostile, component('</text><script>alert("x")</script>'), "evil");
    const svg = toDiagramSvg(hostile.components, hostile.relationships);

    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;");
  });

  it("marks assumptions with a dashed outline and asynchronous connections with a dashed line", () => {
    let p = createProject({ name: "Mixed", description: "An assumed component and an event." });
    p = addComponent(p, component("Guessed", "service", { provenance: "assumption" }), "guess");
    p = addComponent(p, component("Worker"), "worker");
    p = addRelationship(p, { source: "guess", target: "worker", protocol: "Kafka", label: "publishes", async: true }, "evt");

    const svg = toDiagramSvg(p.components, p.relationships);
    expect(svg).toContain('stroke-dasharray="5 4"'); // the assumed component
    expect(svg).toContain('stroke-dasharray="7 5"'); // the asynchronous connection
    expect(svg).toContain("Asynchronous");
    expect(svg).not.toContain(">Synchronous<");
  });

  it("keys only the component kinds that are actually used", () => {
    const svg = toDiagramSvg(project.components, project.relationships);
    expect(svg).toContain(">Client<");
    expect(svg).toContain(">Database<");
    expect(svg).not.toContain(">Message queue<");
  });

  it("translates every word in the key when given other labels", () => {
    const svg = toDiagramSvg(
      project.components,
      project.relationships,
      {},
      {
        kinds: { client: "Cliente", gateway: "Pasarela", service: "Servicio", database: "Base de datos", cache: "Cache", queue: "Cola", external: "Servicio externo" },
        synchronous: "Sincrona",
        asynchronous: "Asincrona",
      },
    );
    expect(svg).toContain(">Cliente<");
    expect(svg).toContain(">Base de datos<");
    expect(svg).toContain(">Sincrona<");
    expect(svg).not.toContain(">Synchronous<");
  });

  it("can be left without a legend", () => {
    const svg = toDiagramSvg(project.components, project.relationships, { legend: false });
    expect(svg).not.toContain(">Client<");
  });

  it("adds the title, subtitle and footer when asked", () => {
    const svg = toDiagramSvg(project.components, project.relationships, {
      title: "QuickBite",
      subtitle: "Food delivery",
      footer: "Made with Architecter",
    });
    expect(svg).toContain("<title>QuickBite</title>");
    expect(svg).toContain(">QuickBite<");
    expect(svg).toContain(">Food delivery<");
    expect(svg).toContain(">Made with Architecter<");
  });

  it("explains itself when there is nothing to draw", () => {
    const svg = toDiagramSvg([], [], { emptyMessage: "Nothing here yet." });
    expect(svg).toContain(">Nothing here yet.<");
    expect(svg).toContain("</svg>");
  });
});

describe("flow recording timing", () => {
  const flow = {
    id: "f1",
    name: "Place an order",
    description: "",
    steps: [
      { edgeIds: ["r1"], caption: "First" },
      { edgeIds: ["r2"], caption: "Second" },
      { edgeIds: ["r3"], caption: "Third" },
    ],
  };
  const STEP = 1_000;

  it("shows the still diagram during the lead-in", () => {
    expect(frameAt(0, flow, STEP)).toEqual({ stepIndex: -1, progress: 0 });
    expect(frameAt(LEAD_MS - 1, flow, STEP)).toEqual({ stepIndex: -1, progress: 0 });
  });

  it("starts the first step right after the lead-in", () => {
    expect(frameAt(LEAD_MS, flow, STEP)).toEqual({ stepIndex: 0, progress: 0 });
    expect(frameAt(LEAD_MS + STEP / 2, flow, STEP)).toEqual({ stepIndex: 0, progress: 0.5 });
  });

  it("moves to the next step exactly on the boundary", () => {
    expect(frameAt(LEAD_MS + STEP, flow, STEP)).toEqual({ stepIndex: 1, progress: 0 });
    expect(frameAt(LEAD_MS + STEP * 2, flow, STEP)).toEqual({ stepIndex: 2, progress: 0 });
  });

  it("returns to the still diagram once every step has played", () => {
    expect(frameAt(LEAD_MS + STEP * flow.steps.length, flow, STEP)).toEqual({ stepIndex: -1, progress: 1 });
    expect(frameAt(LEAD_MS + STEP * flow.steps.length + TAIL_MS, flow, STEP)).toEqual({ stepIndex: -1, progress: 1 });
  });

  it("names the file after the codec the browser chose", () => {
    expect(recordingExtension("video/webm;codecs=vp9")).toBe("webm");
    expect(recordingExtension("video/mp4")).toBe("mp4");
  });
});
