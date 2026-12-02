import type { ArchComponent, FlowScenario, Relationship } from "@/domain/types";
import { computeGeometry, pointOnCurve, type DiagramGeometry, type EdgeCurve } from "./diagramGeometry";
import { DIAGRAM_FONT, DIAGRAM_PALETTE as P } from "./diagramPalette";
import { toDiagramSvg } from "./diagramSvg";

/**
 * Records a flow simulation as a video file, in the browser.
 *
 * Rather than screen-capturing the interface, the diagram is rendered once as the same SVG the
 * export produces and used as the still background; only the moving parts — the highlighted
 * connections, the glow around the components taking part and the travelling pulse — are drawn
 * on top, frame by frame. The canvas is captured with MediaRecorder, so nothing is uploaded and
 * no extra library is needed.
 */

export interface RecordFlowOptions {
  components: readonly ArchComponent[];
  relationships: readonly Relationship[];
  flow: FlowScenario;
  /** Milliseconds per step, as in the interface: 1300 at 1×. */
  stepMs: number;
  /** Pixel density of the recording. */
  scale?: number;
  /** Reports progress from 0 to 1 while recording. */
  onProgress?: (fraction: number) => void;
}

export const FPS = 30;
/** A moment of the still diagram before and after the run, so the video does not jump. */
export const LEAD_MS = 600;
export const TAIL_MS = 900;
/** The pulse lands before the next step starts, exactly as the on-screen edge animation does. */
const TRAVEL_FRACTION = 0.8;

const TITLE_BAND = 44;
const CAPTION_BAND = 64;
const SIDE_PAD = 24;

/** Codecs in order of preference. WebM is what browsers that can record reliably produce. */
const MIME_TYPES = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"];

/** False where the browser cannot record a canvas (older Safari, locked-down environments). */
export function canRecordFlow(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.MediaRecorder === "function" &&
    typeof HTMLCanvasElement !== "undefined" &&
    typeof HTMLCanvasElement.prototype.captureStream === "function" &&
    MIME_TYPES.some((type) => MediaRecorder.isTypeSupported(type))
  );
}

const supportedMimeType = (): string => MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";

/** The file extension that matches the codec the browser chose. */
export const recordingExtension = (mimeType: string): string => (mimeType.startsWith("video/mp4") ? "mp4" : "webm");

function loadImage(svg: string): Promise<HTMLImageElement> {
  const source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The diagram could not be prepared for recording."));
    image.src = source;
  });
}

/** Greedy word wrap against the real measured width of the font in use. */
function wrapText(context: CanvasRenderingContext2D, value: string, maxWidth: number, maxLines = 2): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (context.measureText(candidate).width <= maxWidth || !line) {
      line = candidate;
      continue;
    }
    lines.push(line);
    line = word;
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && line) lines.push(line);

  // Anything that did not fit is marked, never silently dropped.
  const last = lines[maxLines - 1];
  if (lines.length === maxLines && last && context.measureText(value).width > maxWidth * maxLines) {
    let truncated = last;
    while (truncated.length > 1 && context.measureText(`${truncated}…`).width > maxWidth) truncated = truncated.slice(0, -1);
    lines[maxLines - 1] = `${truncated}…`;
  }
  return lines;
}

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

const traceCurve = (context: CanvasRenderingContext2D, edge: EdgeCurve) => {
  context.beginPath();
  context.moveTo(edge.start.x, edge.start.y);
  context.bezierCurveTo(edge.control1.x, edge.control1.y, edge.control2.x, edge.control2.y, edge.end.x, edge.end.y);
};

export interface Frame {
  /** Index of the step being played, or -1 during the lead-in and the tail. */
  stepIndex: number;
  /** How far through the current step, from 0 to 1. */
  progress: number;
}

export function frameAt(elapsed: number, flow: FlowScenario, stepMs: number): Frame {
  const afterLead = elapsed - LEAD_MS;
  if (afterLead < 0) return { stepIndex: -1, progress: 0 };
  const stepIndex = Math.floor(afterLead / stepMs);
  if (stepIndex >= flow.steps.length) return { stepIndex: -1, progress: 1 };
  return { stepIndex, progress: (afterLead % stepMs) / stepMs };
}

function drawFrame(
  context: CanvasRenderingContext2D,
  base: HTMLImageElement,
  geometry: DiagramGeometry,
  flow: FlowScenario,
  frame: Frame,
  width: number,
  height: number,
) {
  context.save();
  context.fillStyle = P.background;
  context.fillRect(0, 0, width, height);

  // Title band: the flow being played, and which step of how many.
  context.fillStyle = P.ink;
  context.font = `600 15px ${DIAGRAM_FONT}`;
  context.textBaseline = "middle";
  context.fillText(flow.name, SIDE_PAD, TITLE_BAND / 2);
  if (frame.stepIndex >= 0) {
    context.fillStyle = P.muted;
    context.font = `400 12px ${DIAGRAM_FONT}`;
    context.textAlign = "right";
    context.fillText(`Step ${frame.stepIndex + 1} of ${flow.steps.length}`, width - SIDE_PAD, TITLE_BAND / 2);
    context.textAlign = "left";
  }

  context.drawImage(base, 0, TITLE_BAND, geometry.width, geometry.height);

  const step = frame.stepIndex >= 0 ? flow.steps[frame.stepIndex] : undefined;
  if (step) {
    const active = new Set(step.edgeIds);
    const edges = geometry.edges.filter((edge) => active.has(edge.id));
    const nodeIds = new Set(edges.flatMap((edge) => [edge.source, edge.target]));

    context.save();
    context.translate(0, TITLE_BAND);

    // A ring around every component taking part, matching the glow in the interface.
    for (const id of nodeIds) {
      const node = geometry.byId[id];
      if (!node) continue;
      context.strokeStyle = P.pulseSync;
      context.lineWidth = 3;
      context.shadowColor = P.pulseSync;
      context.shadowBlur = 18;
      roundedRect(context, node.x - 2, node.y - 2, node.width + 4, node.height + 4, 11);
      context.stroke();
      context.shadowBlur = 0;
    }

    for (const edge of edges) {
      const colour = edge.async ? P.pulseAsync : P.pulseSync;
      context.strokeStyle = colour;
      context.lineWidth = 3;
      context.setLineDash(edge.async ? [7, 5] : []);
      traceCurve(context, edge);
      context.stroke();
      context.setLineDash([]);

      // The pulse and its short tail, travelling the curve within the step.
      const head = Math.min(1, frame.progress / TRAVEL_FRACTION);
      [0, 0.035, 0.07, 0.105].forEach((lag, index) => {
        const t = head - lag;
        if (t <= 0) return;
        const point = pointOnCurve(edge, t);
        context.globalAlpha = 1 - index * 0.22;
        context.fillStyle = colour;
        context.shadowColor = colour;
        context.shadowBlur = 14;
        context.beginPath();
        context.arc(point.x, point.y, 7 - index * 1.3, 0, Math.PI * 2);
        context.fill();
        context.shadowBlur = 0;
        context.globalAlpha = 1;
      });
    }
    context.restore();

    // Caption, in the same dark pill the interface uses.
    const captionTop = height - CAPTION_BAND + 8;
    context.font = `400 13px ${DIAGRAM_FONT}`;
    const maxTextWidth = width - SIDE_PAD * 2 - 54;
    const lines = wrapText(context, step.caption, maxTextWidth);
    const pillHeight = Math.max(34, lines.length * 17 + 16);
    const pillWidth = Math.min(width - SIDE_PAD * 2, Math.max(...lines.map((line) => context.measureText(line).width)) + 74);
    const pillX = (width - pillWidth) / 2;

    context.fillStyle = "#1d2433";
    roundedRect(context, pillX, captionTop, pillWidth, pillHeight, 12);
    context.fill();

    context.fillStyle = P.pulseSync;
    context.beginPath();
    context.arc(pillX + 26, captionTop + pillHeight / 2, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#1d2433";
    context.font = `700 11px ${DIAGRAM_FONT}`;
    context.textAlign = "center";
    context.fillText(String(frame.stepIndex + 1), pillX + 26, captionTop + pillHeight / 2 + 1);

    context.textAlign = "left";
    context.fillStyle = "#ffffff";
    context.font = `400 13px ${DIAGRAM_FONT}`;
    lines.forEach((line, index) => {
      context.fillText(line, pillX + 46, captionTop + pillHeight / 2 - (lines.length - 1) * 8.5 + index * 17);
    });
  }

  context.restore();
}

/** Records the flow and resolves the finished video, together with the type the browser chose. */
export async function recordFlow(options: RecordFlowOptions): Promise<{ blob: Blob; mimeType: string }> {
  const { components, relationships, flow, stepMs, scale = 2, onProgress } = options;
  if (!canRecordFlow()) throw new Error("This browser cannot record a video. Export the diagram as a PNG instead.");
  if (flow.steps.length === 0) throw new Error("This flow has no steps to play.");

  const geometry = computeGeometry(components, relationships);
  // No title, legend or footer on the background: the geometry then lines up with the image
  // one to one, and the bands around it are drawn here instead.
  const base = await loadImage(toDiagramSvg(components, relationships, { legend: false }));

  const width = geometry.width;
  const height = TITLE_BAND + geometry.height + CAPTION_BAND;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not create the recording canvas.");
  context.scale(scale, scale);

  const mimeType = supportedMimeType();
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const total = LEAD_MS + flow.steps.length * stepMs + TAIL_MS;

  const finished = new Promise<{ blob: Blob; mimeType: string }>((resolve, reject) => {
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      const type = recorder.mimeType || mimeType || "video/webm";
      resolve({ blob: new Blob(chunks, { type }), mimeType: type });
    };
    recorder.onerror = () => {
      stream.getTracks().forEach((track) => track.stop());
      reject(new Error("The recording failed part way through."));
    };
  });

  // The first frame is drawn before recording starts, so the video never opens on a blank canvas.
  drawFrame(context, base, geometry, flow, { stepIndex: -1, progress: 0 }, width, height);
  recorder.start();

  const started = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = performance.now() - started;
      drawFrame(context, base, geometry, flow, frameAt(elapsed, flow, stepMs), width, height);
      onProgress?.(Math.min(1, elapsed / total));
      if (elapsed >= total) {
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  recorder.stop();
  return finished;
}
