"use client";

import { useEffect, useRef, useState } from "react";
import { encodeSharePayload, omittedFromShare, shareUrl, SHARE_HARD_LIMIT, SHARE_SOFT_LIMIT } from "@/domain/sharing";
import type { Project } from "@/domain/types";
import { Modal } from "@/components/ui/Modal";

/**
 * Builds a link that carries the whole project inside its fragment.
 *
 * Nothing is uploaded: the part of a URL after `#` is never sent to a server, so the project
 * travels only between the people who hold the link. That also means there is nothing to delete
 * afterwards — whoever has the link has the project, which the dialog says plainly.
 */

type State = { status: "working" } | { status: "ready"; url: string } | { status: "failed"; message: string };

export function ShareModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const [state, setState] = useState<State>({ status: "working" });
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const omitted = omittedFromShare(project);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const payload = await encodeSharePayload(project);
        if (!cancelled) setState({ status: "ready", url: shareUrl(window.location.origin, payload) });
      } catch {
        if (!cancelled) setState({ status: "failed", message: "This project could not be packed into a link. Export a JSON backup instead." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [project]);

  const copy = async () => {
    if (state.status !== "ready") return;
    try {
      await navigator.clipboard.writeText(state.url);
      setCopied(true);
    } catch {
      // Clipboard access can be refused (an insecure origin, or a browser setting): select the
      // text so the usual keyboard shortcut still works.
      inputRef.current?.select();
      setCopied(false);
    }
  };

  const tooLong = state.status === "ready" && state.url.length > SHARE_HARD_LIMIT;
  const longish = state.status === "ready" && state.url.length > SHARE_SOFT_LIMIT && !tooLong;

  return (
    <Modal title="Share a read-only link" onClose={onClose}>
      <p className="fs-xs text-muted-ar">
        The whole project is packed into the link itself, after the <code>#</code>. Browsers never send that part to a server, so nothing is uploaded and there is no copy to delete later.{" "}
        <strong>Anyone with the link can read the project</strong>, and a link already sent cannot be taken back.
      </p>

      {state.status === "working" && (
        <p aria-busy="true" role="status">
          Packing the project…
        </p>
      )}

      {state.status === "failed" && (
        <div className="alert alert-danger py-2 fs-xs" role="alert">
          {state.message}
        </div>
      )}

      {state.status === "ready" && (
        <>
          <label htmlFor="share-url" className="form-label fw-semibold">
            Link
          </label>
          <div className="d-flex gap-2 mb-2">
            <input id="share-url" ref={inputRef} className="form-control font-monospace fs-xs" value={state.url} readOnly onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn btn-primary text-nowrap" onClick={() => void copy()} disabled={tooLong}>
              <i className="bi bi-clipboard me-1" aria-hidden="true" />
              Copy
            </button>
          </div>
          <p className="fs-xs text-muted-ar" role="status">
            {copied ? "Copied to the clipboard. " : ""}
            {state.url.length.toLocaleString()} characters.
          </p>

          {longish && (
            <div className="alert alert-warning py-2 fs-xs" role="note">
              This is a long link. Browsers handle it, but some chat apps and issue trackers cut long links in half. If it arrives broken, send a JSON backup instead.
            </div>
          )}
          {tooLong && (
            <div className="alert alert-danger py-2 fs-xs" role="alert">
              This project is too large to travel in a link. Export a JSON backup from this same dialog and send the file.
            </div>
          )}
        </>
      )}

      {omitted.length > 0 && (
        <p className="fs-xs text-muted-ar mb-0">
          Not included in the link: {omitted.join(" and ")}. Snapshots would make it far too long, and uploaded documents hold text you may not want to pass on. A JSON backup keeps the snapshots.
        </p>
      )}
    </Modal>
  );
}
