/**
 * Turns an SVG string into a PNG, in the browser, with no library and no network.
 *
 * The SVG is loaded as an image from a data URL and drawn onto a canvas. It references no external
 * resource, so the canvas is never tainted and `toBlob` is allowed to read it back.
 */

/** Canvases have an upper bound on total pixels; beyond it browsers silently return a blank image. */
const MAX_PIXELS = 36_000_000;

function drawingContext(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not create the image canvas.");
  return { canvas, context };
}

function loadSvgImage(svg: string): Promise<HTMLImageElement> {
  // encodeURIComponent, not base64: it keeps the data URL valid for any character in a project name.
  const source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The diagram could not be rendered as an image."));
    image.src = source;
  });
}

/**
 * Rasterises an SVG document. `scale` is the pixel density: 2 gives a crisp image for slides and
 * retina screens. It is reduced automatically for very large diagrams.
 */
export async function svgToPngBlob(svg: string, scale = 2): Promise<Blob> {
  const image = await loadSvgImage(svg);
  // Browsers report the intrinsic size from the SVG's own width and height attributes.
  const baseWidth = image.naturalWidth || image.width;
  const baseHeight = image.naturalHeight || image.height;
  if (!baseWidth || !baseHeight) throw new Error("The diagram has no size to render.");

  const safeScale = Math.min(scale, Math.sqrt(MAX_PIXELS / (baseWidth * baseHeight)));
  const width = Math.max(1, Math.round(baseWidth * safeScale));
  const height = Math.max(1, Math.round(baseHeight * safeScale));

  const { canvas, context } = drawingContext(width, height);
  // The exported diagram is always drawn on white, whatever theme the author is using.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The image could not be saved."))), "image/png");
  });
}
