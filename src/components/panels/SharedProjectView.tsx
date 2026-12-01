"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { decodeSharePayload } from "@/domain/sharing";
import { duplicateProject } from "@/domain/project";
import { riskScore, sortRisksBySeverity } from "@/domain/risks";
import type { Project } from "@/domain/types";
import { DiagramCanvas, type Selection } from "@/components/diagram/DiagramCanvas";
import { Credits } from "@/components/ui/Credits";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { useFlowSimulation } from "@/hooks/useFlowSimulation";
import { KIND_META } from "@/services/kindMeta";
import { getProjectRepository } from "@/state/store";

/**
 * A project someone shared as a link, shown read-only.
 *
 * The project travels in the URL fragment, which the browser never sends to a server, so this
 * page reads it entirely in the browser. It is validated with the same schema as an imported
 * backup before anything is rendered: a link is untrusted input.
 */

type State = { status: "reading" } | { status: "ready"; project: Project } | { status: "invalid"; errors: string[] };

const subscribeToHash = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};

export function SharedProjectView() {
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => "",
  );
  const [state, setState] = useState<State>({ status: "reading" });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await decodeSharePayload(hash);
      if (cancelled) return;
      setState(result.ok ? { status: "ready", project: result.project } : { status: "invalid", errors: result.errors });
    })();
    return () => {
      cancelled = true;
    };
  }, [hash]);

  if (state.status === "reading") {
    return (
      <main id="main-content" tabIndex={-1} className="ar-main container-xl" aria-busy="true">
        <p className="text-muted-ar">Opening the shared project…</p>
      </main>
    );
  }

  if (state.status === "invalid") {
    return (
      <main id="main-content" tabIndex={-1} className="ar-main container-xl">
        <h1 className="h3">This link could not be opened</h1>
        <ul className="text-muted-ar">
          {state.errors.map((error, index) => (
            <li key={index}>{error}</li>
          ))}
        </ul>
        <Link href="/" className="btn btn-primary">
          Go to my projects
        </Link>
      </main>
    );
  }

  return <SharedProject project={state.project} />;
}

function SharedProject({ project }: { project: Project }) {
  const router = useRouter();
  const [selection, setSelection] = useState<Selection>(null);
  const [flowChoice, setFlowId] = useState("");
  const [speed, setSpeed] = useState(1);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { state, play, stop } = useFlowSimulation(speed);

  const flowId = project.flows.some((f) => f.id === flowChoice) ? flowChoice : (project.flows[0]?.id ?? "");
  const flow = project.flows.find((f) => f.id === flowId);
  const simulating = state.runningFlowId !== null;

  const saveToBrowser = useCallback(() => {
    setSaveError(null);
    try {
      const repository = getProjectRepository();
      // An id already in use means the reader has this project (or a different one that was given
      // the same id): keep both rather than overwrite anything of theirs.
      const existing = repository.get(project.id);
      const toSave = existing ? duplicateProject(project, repository.list().map((p) => p.name)) : project;
      repository.save(toSave);
      router.push(`/projects/${toSave.id}`);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "This project could not be saved in your browser.");
    }
  }, [project, router]);

  return (
    <main id="main-content" tabIndex={-1} className="ar-main container-xl">
      <div className="alert alert-info d-flex flex-wrap align-items-center gap-2 py-2" role="note">
        <i className="bi bi-share me-1" aria-hidden="true" />
        <span className="fs-xs">
          <strong>Shared project, read-only.</strong> It was sent to you inside this link and is not saved anywhere. Save it to edit it; it then lives in this browser only.
        </span>
        <span className="ms-auto d-flex gap-2">
          <button type="button" className="btn btn-sm btn-primary text-nowrap" onClick={saveToBrowser}>
            <i className="bi bi-download me-1" aria-hidden="true" />
            Save in my browser
          </button>
        </span>
      </div>
      {saveError && (
        <div className="alert alert-danger py-2 fs-xs" role="alert">
          {saveError}
        </div>
      )}

      <header className="mb-3">
        <h1 className="h3 mb-1">{project.name}</h1>
        {project.tagline && <p className="text-muted-ar mb-1">{project.tagline}</p>}
        {project.description && <p className="mb-0">{project.description}</p>}
      </header>

      <section className="ar-card mb-4" aria-labelledby="shared-diagram-h">
        <div className="ar-card-header">
          <h2 id="shared-diagram-h" className="h6 mb-0">
            Architecture
          </h2>
          {project.flows.length > 0 && (
            <div className="d-flex align-items-center gap-2">
              <label htmlFor="shared-flow" className="fs-xs text-muted-ar mb-0">
                Flow
              </label>
              <select
                id="shared-flow"
                className="form-select form-select-sm"
                style={{ width: "auto", maxWidth: 170 }}
                value={flowId}
                disabled={simulating}
                onChange={(e) => setFlowId(e.target.value)}
              >
                {project.flows.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              {simulating ? (
                <button type="button" className="btn btn-sm btn-danger sim-btn" onClick={stop}>
                  <i className="bi bi-stop-fill me-1" aria-hidden="true" />
                  Stop
                </button>
              ) : (
                <button type="button" className="btn btn-sm btn-primary sim-btn" disabled={!flow || flow.steps.length === 0} onClick={() => flow && play(flow)}>
                  <i className="bi bi-play-fill me-1" aria-hidden="true" />
                  Simulate flow
                </button>
              )}
              <div className="btn-group btn-group-sm" role="group" aria-label="Simulation speed">
                {[0.5, 1, 2].map((s) => (
                  <button key={s} type="button" className={`btn ${speed === s ? "btn-secondary" : "btn-outline-secondary"}`} aria-pressed={speed === s} onClick={() => setSpeed(s)}>
                    {s}×
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="workspace-canvas" style={{ height: "min(62vh, 560px)" }}>
          {project.components.length === 0 ? (
            <p className="text-muted-ar p-4 mb-0">This project has no architecture yet.</p>
          ) : (
            <DiagramCanvas
              components={project.components}
              relationships={project.relationships}
              selection={selection}
              onSelect={setSelection}
              activeEdgeIds={state.activeEdgeIds}
              runId={state.runId}
              stepMs={state.stepMs}
              simulating={simulating}
            />
          )}
          {simulating && state.caption && (
            <div className="sim-caption" role="status" aria-live="polite">
              <span className="step-no">{state.stepIndex + 1}</span>
              <span>{state.caption}</span>
            </div>
          )}
        </div>
      </section>

      <div className="row g-3">
        <div className="col-12 col-lg-6">
          <section className="ar-card ar-card-body h-100" aria-labelledby="shared-req-h">
            <h2 id="shared-req-h" className="h6">
              Requirements
            </h2>
            <ul className="fs-xs ps-3 mb-2">
              {project.functionalRequirements.slice(0, 8).map((r) => (
                <li key={r.id}>
                  {r.text} <ProvenanceBadge value={r.provenance} />
                </li>
              ))}
              {project.functionalRequirements.length === 0 && <li className="text-muted-ar">None recorded.</li>}
            </ul>
            {project.functionalRequirements.length > 8 && <p className="fs-xs text-muted-ar mb-2">and {project.functionalRequirements.length - 8} more.</p>}
            {project.targets.length > 0 && (
              <>
                <h3 className="h6 fs-xs text-uppercase text-muted-ar">Targets</h3>
                <ul className="fs-xs ps-3 mb-0">
                  {project.targets.map((t) => (
                    <li key={t.id}>
                      <strong>{t.label}:</strong> {t.value}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <div className="col-12 col-lg-6">
          <section className="ar-card ar-card-body h-100" aria-labelledby="shared-comp-h">
            <h2 id="shared-comp-h" className="h6">
              Components ({project.components.length})
            </h2>
            <ul className="fs-xs ps-3 mb-0">
              {project.components.map((c) => (
                <li key={c.id}>
                  <strong>{c.name}</strong> — {KIND_META[c.kind].label}
                  {c.technology ? ` · ${c.technology}` : ""}
                </li>
              ))}
              {project.components.length === 0 && <li className="text-muted-ar">None yet.</li>}
            </ul>
          </section>
        </div>

        {project.adrs.length > 0 && (
          <div className="col-12 col-lg-6">
            <section className="ar-card ar-card-body h-100" aria-labelledby="shared-adr-h">
              <h2 id="shared-adr-h" className="h6">
                Decisions ({project.adrs.length})
              </h2>
              <ul className="fs-xs ps-3 mb-0">
                {[...project.adrs]
                  .sort((a, b) => a.number - b.number)
                  .map((adr) => (
                    <li key={adr.id}>
                      ADR-{String(adr.number).padStart(3, "0")}: {adr.title} <span className={`status-badge status-${adr.status}`}>{adr.status}</span>
                    </li>
                  ))}
              </ul>
            </section>
          </div>
        )}

        {project.risks.length > 0 && (
          <div className="col-12 col-lg-6">
            <section className="ar-card ar-card-body h-100" aria-labelledby="shared-risk-h">
              <h2 id="shared-risk-h" className="h6">
                Risks ({project.risks.length})
              </h2>
              <ul className="fs-xs ps-3 mb-0">
                {sortRisksBySeverity(project.risks).map((risk) => (
                  <li key={risk.id}>
                    {risk.title} <span className="text-muted-ar">({riskScore(risk)}/9)</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>

      <footer className="mt-4 pt-3 border-top">
        <Credits className="mb-0" />
      </footer>
    </main>
  );
}
