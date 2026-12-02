import { exportProjectJson, parseProjectJson, type ParseResult } from "./exchange";
import type { Project } from "./types";

/**
 * Sharing a project through a link, with no server and no database.
 *
 * The project is compressed and written into the URL's fragment (the part after `#`). A fragment
 * is never sent to the server by the browser, so a shared design stays between the people who
 * hold the link: nothing is uploaded, stored or logged anywhere.
 *
 * The payload is the very same envelope the JSON backup uses, so the reader goes through exactly
 * the same validation and version checks as an imported file.
 */

/** Snapshots and uploaded documents never travel in a link. See `shareableProject`. */
export function shareableProject(project: Project): Project {
  return { ...project, snapshots: [], documents: [] };
}

/** What was dropped, so the interface can say so plainly before anyone sends the link. */
export function omittedFromShare(project: Project): string[] {
  const omitted: string[] = [];
  if (project.snapshots.length > 0) omitted.push("snapshots");
  if (project.documents.length > 0) omitted.push("source documents");
  return omitted;
}

/**
 * Comfortably inside what browsers, chat apps and issue trackers keep intact. Longer links still
 * work in a modern browser, but they get cut by anything that linkifies text.
 */
export const SHARE_SOFT_LIMIT = 8_000;
/** Past this a link is not a sensible way to move a project: offer the JSON backup instead. */
export const SHARE_HARD_LIMIT = 60_000;

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  // In chunks, because spreading a large array into String.fromCharCode overflows the call stack.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function through(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

const compress = (bytes: Uint8Array): Promise<Uint8Array> => through(new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("gzip")));

const decompress = (bytes: Uint8Array): Promise<Uint8Array> => through(new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip")));

/** Builds the fragment payload for a share link. Gzip typically shrinks a project to a fifth. */
export async function encodeSharePayload(project: Project): Promise<string> {
  const json = exportProjectJson(shareableProject(project));
  return toBase64Url(await compress(new TextEncoder().encode(json)));
}

/**
 * Reads a payload back into a project. Never throws: a damaged or truncated link is reported the
 * same way a damaged backup file is.
 */
export async function decodeSharePayload(payload: string): Promise<ParseResult> {
  const clean = payload.trim().replace(/^#/, "");
  if (!clean) return { ok: false, errors: ["This link carries no project."] };
  if (!BASE64URL_PATTERN.test(clean)) return { ok: false, errors: ["This link is not a valid Architecter share link."] };

  let json: string;
  try {
    json = new TextDecoder().decode(await decompress(fromBase64Url(clean)));
  } catch {
    // Truncation is the common cause: chat apps and issue trackers cut long links.
    return { ok: false, errors: ["This link could not be read. It was probably cut short on its way here; ask for it again, or for a JSON backup."] };
  }
  return parseProjectJson(json);
}

/** The full link to hand to someone, given where the app is running. */
export function shareUrl(origin: string, payload: string): string {
  return `${origin.replace(/\/$/, "")}/s#${payload}`;
}
