import { describe, expect, it } from "vitest";
import { createSnapshot } from "@/domain/snapshots";
import {
  decodeSharePayload,
  encodeSharePayload,
  omittedFromShare,
  shareUrl,
  shareableProject,
  SHARE_HARD_LIMIT,
  SHARE_SOFT_LIMIT,
} from "@/domain/sharing";
import { demoProject } from "@/mock/demoProject";
import { smallProject } from "./helpers";

describe("what a share link carries", () => {
  it("leaves out snapshots and uploaded documents", () => {
    const withSnapshot = createSnapshot(smallProject(), "Before changes");
    expect(withSnapshot.snapshots.length).toBe(1);

    const shareable = shareableProject(withSnapshot);
    expect(shareable.snapshots).toEqual([]);
    expect(shareable.documents).toEqual([]);
    // Everything else survives untouched.
    expect(shareable.components).toEqual(withSnapshot.components);
    expect(shareable.name).toBe(withSnapshot.name);
  });

  it("says what it had to leave out", () => {
    expect(omittedFromShare(smallProject())).toEqual([]);
    expect(omittedFromShare(createSnapshot(smallProject(), "A snapshot"))).toEqual(["snapshots"]);
  });
});

describe("the share codec", () => {
  it("brings a project back exactly as it went in", async () => {
    const project = smallProject();
    const decoded = await decodeSharePayload(await encodeSharePayload(project));

    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.project).toEqual(shareableProject(project));
  });

  it("survives names with accents, emoji and markup", async () => {
    const project = { ...smallProject(), name: "Diseño <b>café</b> ☕", tagline: "Acentos y símbolos: ñ, ü, €" };
    const decoded = await decodeSharePayload(await encodeSharePayload(project));

    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.project.name).toBe("Diseño <b>café</b> ☕");
    expect(decoded.project.tagline).toBe("Acentos y símbolos: ñ, ü, €");
  });

  it("produces a URL-safe payload with no characters that need escaping", async () => {
    const payload = await encodeSharePayload(demoProject);
    expect(payload).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encodeURIComponent(payload)).toBe(payload);
  });

  it("compresses enough for a real project to fit in a link", async () => {
    const payload = await encodeSharePayload(demoProject);
    const raw = JSON.stringify(demoProject).length;

    expect(payload.length).toBeLessThan(raw / 2);
    expect(payload.length).toBeLessThan(SHARE_HARD_LIMIT);
  });

  it("keeps the limits in a sensible order", () => {
    expect(SHARE_SOFT_LIMIT).toBeLessThan(SHARE_HARD_LIMIT);
  });

  it("reads a payload that still has its leading hash", async () => {
    const payload = await encodeSharePayload(smallProject());
    expect((await decodeSharePayload(`#${payload}`)).ok).toBe(true);
  });
});

describe("a link that cannot be trusted", () => {
  it("reports an empty fragment", async () => {
    for (const value of ["", "#", "   "]) {
      const result = await decodeSharePayload(value);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors[0]).toContain("no project");
    }
  });

  it("rejects anything that is not base64url", async () => {
    const result = await decodeSharePayload("not a payload!!");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain("not a valid");
  });

  it("explains a truncated link instead of throwing", async () => {
    const payload = await encodeSharePayload(demoProject);
    const result = await decodeSharePayload(payload.slice(0, Math.floor(payload.length / 2)));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain("cut short");
  });

  it("refuses valid compressed data that is not an Architecter project", async () => {
    // Gzip of a plain JSON object, so decompression succeeds and validation is what fails.
    const bytes = new TextEncoder().encode(JSON.stringify({ hello: "world" }));
    const compressed = new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    let binary = "";
    compressed.forEach((b) => (binary += String.fromCharCode(b)));
    const payload = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

    const result = await decodeSharePayload(payload);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain("not an Architecter project backup");
  });
});

describe("the link itself", () => {
  it("puts the payload in the fragment, which browsers never send to a server", () => {
    expect(shareUrl("https://example.com", "abc")).toBe("https://example.com/s#abc");
  });

  it("does not double the slash when the origin has one", () => {
    expect(shareUrl("https://example.com/", "abc")).toBe("https://example.com/s#abc");
  });
});
