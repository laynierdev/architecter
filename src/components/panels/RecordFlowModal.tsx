"use client";

import { useState } from "react";
import type { Project } from "@/domain/types";
import { Modal } from "@/components/ui/Modal";
import { downloadBlob, slug } from "@/components/ui/download";
import { BASE_STEP_MS } from "@/hooks/useFlowSimulation";
import { canRecordFlow, recordFlow, recordingExtension, LEAD_MS, TAIL_MS } from "@/services/flowRecording";

/**
 * Records one flow as a video file. The recording is produced from the project data on a canvas
 * in this browser; nothing is captured from the screen and nothing leaves the machine.
 */

const SPEEDS = [0.5, 1, 2];

export function RecordFlowModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const [flowId, setFlowId] = useState(project.flows[0]?.id ?? "");
  const [speed, setSpeed] = useState(1);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const flow = project.flows.find((f) => f.id === flowId);
  const supported = canRecordFlow();
  const stepMs = BASE_STEP_MS / speed;
  const seconds = flow ? Math.round(((LEAD_MS + flow.steps.length * stepMs + TAIL_MS) / 1000) * 10) / 10 : 0;
  const recording = progress !== null;

  const start = async () => {
    if (!flow) return;
    setError(null);
    setDone(null);
    setProgress(0);
    try {
      const { blob, mimeType } = await recordFlow({
        components: project.components,
        relationships: project.relationships,
        flow,
        stepMs,
        onProgress: setProgress,
      });
      const filename = `${slug(project.name)}-${slug(flow.name)}.${recordingExtension(mimeType)}`;
      downloadBlob(filename, blob);
      setDone(filename);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The flow could not be recorded.");
    } finally {
      setProgress(null);
    }
  };

  return (
    <Modal title="Record the flow" onClose={onClose}>
      <p className="fs-xs text-muted-ar">
        Plays the flow onto a canvas and saves it as a video: the diagram, the connections lighting up in order and the caption for each step. It is drawn from your project, not captured from the
        screen, so the result is clean at any window size and nothing leaves this browser.
      </p>

      {!supported && (
        <div className="alert alert-warning py-2 fs-xs" role="note">
          This browser cannot record a canvas. Try a recent Chrome, Edge or Firefox, or export the diagram as a PNG instead.
        </div>
      )}

      {project.flows.length === 0 ? (
        <p className="text-muted-ar">This project has no flows to play yet.</p>
      ) : (
        <>
          <div className="mb-3">
            <label htmlFor="record-flow" className="form-label fw-semibold">
              Flow
            </label>
            <select id="record-flow" className="form-select" value={flowId} disabled={recording} onChange={(e) => setFlowId(e.target.value)}>
              {project.flows.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.steps.length} steps)
                </option>
              ))}
            </select>
          </div>

          <div className="mb-3">
            <span className="form-label fw-semibold d-block">Speed</span>
            <div className="btn-group btn-group-sm" role="group" aria-label="Recording speed">
              {SPEEDS.map((s) => (
                <button key={s} type="button" className={`btn ${speed === s ? "btn-secondary" : "btn-outline-secondary"}`} aria-pressed={speed === s} disabled={recording} onClick={() => setSpeed(s)}>
                  {s}×
                </button>
              ))}
            </div>
            <div className="form-text">About {seconds} seconds of video. Slower is easier to follow when presenting.</div>
          </div>

          <button type="button" className="btn btn-primary" disabled={!supported || !flow || flow.steps.length === 0 || recording} onClick={() => void start()}>
            <i className="bi bi-record-circle me-1" aria-hidden="true" />
            {recording ? "Recording…" : "Record and download"}
          </button>

          {recording && (
            <div className="mt-3">
              <div className="progress" role="progressbar" aria-label="Recording progress" aria-valuenow={Math.round((progress ?? 0) * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div className="progress-bar" style={{ width: `${Math.round((progress ?? 0) * 100)}%` }} />
              </div>
              <p className="fs-xs text-muted-ar mt-1 mb-0" role="status">
                Recording plays in real time; keep this tab in front until it finishes.
              </p>
            </div>
          )}

          {done && (
            <div className="alert alert-success py-2 fs-xs mt-3 mb-0" role="status">
              Saved as <code>{done}</code>.
            </div>
          )}
          {error && (
            <div className="alert alert-danger py-2 fs-xs mt-3 mb-0" role="alert">
              {error}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
