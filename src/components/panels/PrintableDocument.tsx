"use client";

import { useMemo } from "react";
import Link from "next/link";
import { rankAlternatives } from "@/domain/comparison";
import { riskScore, sortRisksBySeverity } from "@/domain/risks";
import type { Project } from "@/domain/types";
import { Credits } from "@/components/ui/Credits";
import { KIND_META, PROVENANCE_META } from "@/services/kindMeta";
import { toDiagramSvg } from "@/services/diagramSvg";
import { useProject } from "@/state/ProjectContext";

/**
 * The whole project as one printable document.
 *
 * It is a normal page: the print stylesheet hides the application chrome and the controls, so
 * "Print" in any browser produces a PDF with no extra tooling. Everything comes from the project
 * data, exactly like the Markdown export, and the diagram is the same SVG the export produces —
 * embedded as an image, which keeps it vector-sharp in the PDF and needs no raw HTML injection.
 */

const EMPTY = "—";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section className="print-section" aria-labelledby={id}>
      <h2 id={id} className="h5 border-bottom pb-1 mb-3">
        {title}
      </h2>
      {children}
    </section>
  );
}

function List({ items, empty = "None recorded." }: { items: React.ReactNode[]; empty?: string }) {
  if (items.length === 0) return <p className="text-muted-ar fs-xs">{empty}</p>;
  return (
    <ul className="mb-3">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

function DiagramFigure({ project }: { project: Project }) {
  const source = useMemo(() => {
    if (project.components.length === 0) return null;
    const svg = toDiagramSvg(project.components, project.relationships, { legend: true });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [project.components, project.relationships]);

  if (!source) return <p className="text-muted-ar fs-xs">This project has no architecture diagram yet.</p>;
  return (
    <figure className="print-figure mb-3">
      {/* An <img> keeps the diagram vector-sharp when printed, with no raw HTML injection. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- a data URL, not a file to optimise */}
      <img src={source} alt={`Architecture diagram of ${project.name}`} className="img-fluid" />
    </figure>
  );
}

export function PrintableDocument() {
  const { project } = useProject();
  const componentName = (id: string) => project.components.find((c) => c.id === id)?.name ?? id;
  const ranked = project.alternatives.length > 0 ? rankAlternatives(project.alternatives) : [];

  return (
    <div className="ar-main printable">
      <div className="print-toolbar d-flex flex-wrap gap-2 align-items-center mb-4">
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          <i className="bi bi-printer me-1" aria-hidden="true" />
          Print or save as PDF
        </button>
        <Link href={`/projects/${project.id}`} className="btn btn-outline-secondary">
          Back to the project
        </Link>
        <span className="fs-xs text-muted-ar">
          Your browser&apos;s print dialog can save this as a PDF. Headers, footers and page breaks are up to that dialog.
        </span>
      </div>

      <article className="print-doc">
        <header className="mb-4">
          <h1 className="h2 mb-1">{project.name}</h1>
          {project.tagline && <p className="lead fs-6 text-muted-ar mb-2">{project.tagline}</p>}
          {project.description && <p className="mb-2">{project.description}</p>}
          <p className="fs-xs text-muted-ar mb-0">
            Architecture document · {project.components.length} components · {project.relationships.length} connections · {project.adrs.length} decisions · {project.risks.length} risks
          </p>
        </header>

        <Section id="print-requirements" title="Requirements">
          <h3 className="h6">Functional</h3>
          <List
            items={project.functionalRequirements.map((r) => (
              <span key={r.id}>
                {r.text} <span className="fs-xs text-muted-ar">({r.priority}, {PROVENANCE_META[r.provenance].label.toLowerCase()})</span>
              </span>
            ))}
            empty="No functional requirements recorded."
          />

          <h3 className="h6">Non-functional</h3>
          <List
            items={project.nonFunctionalRequirements.map((r) => (
              <span key={r.id}>
                {r.text} <span className="fs-xs text-muted-ar">({r.category ?? "general"}, {r.priority}, {PROVENANCE_META[r.provenance].label.toLowerCase()})</span>
              </span>
            ))}
            empty="No non-functional requirements recorded."
          />

          <h3 className="h6">Targets</h3>
          <List
            items={project.targets.map((t) => (
              <span key={t.id}>
                <strong>{t.label}:</strong> {t.value} <span className="fs-xs text-muted-ar">({PROVENANCE_META[t.provenance].label.toLowerCase()})</span>
              </span>
            ))}
            empty="No targets stated."
          />

          <h3 className="h6">Assumptions</h3>
          <List
            items={project.assumptions.map((a) => (
              <span key={a.id}>
                {a.text} <span className="fs-xs text-muted-ar">({a.status})</span>
              </span>
            ))}
            empty="No assumptions recorded."
          />

          <h3 className="h6">Open questions</h3>
          <List
            items={project.openQuestions.map((q) => (
              <span key={q.id}>
                {q.question} {q.answer ? <strong>→ {q.answer}</strong> : <span className="fs-xs text-muted-ar">(unanswered)</span>}
              </span>
            ))}
            empty="No open questions."
          />
        </Section>

        <Section id="print-architecture" title="Architecture">
          {project.architectureStyle && (
            <p className="mb-1">
              <strong>Style:</strong> {project.architectureStyle}
            </p>
          )}
          {project.styleJustification && <p>{project.styleJustification}</p>}
          <DiagramFigure project={project} />

          <h3 className="h6">Components</h3>
          {project.components.length === 0 ? (
            <p className="text-muted-ar fs-xs">No components yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-top">
                <thead>
                  <tr>
                    <th scope="col">Component</th>
                    <th scope="col">Kind</th>
                    <th scope="col">Technology</th>
                    <th scope="col">Responsibilities</th>
                    <th scope="col">If it fails</th>
                  </tr>
                </thead>
                <tbody>
                  {project.components.map((c) => (
                    <tr key={c.id}>
                      <th scope="row" className="fw-semibold">
                        {c.name}
                        <span className="d-block fs-xs fw-normal text-muted-ar">{PROVENANCE_META[c.provenance].label}</span>
                      </th>
                      <td className="fs-xs">{KIND_META[c.kind].label}</td>
                      <td className="fs-xs">{c.technology || EMPTY}</td>
                      <td className="fs-xs">{c.responsibilities.length > 0 ? c.responsibilities.join("; ") : c.description || EMPTY}</td>
                      <td className="fs-xs">{c.failureMode || EMPTY}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 className="h6">Connections</h3>
          <List
            items={project.relationships.map((r) => (
              <span key={r.id}>
                {componentName(r.source)} {r.async ? "⇢" : "→"} {componentName(r.target)}: {r.label} <span className="fs-xs text-muted-ar">({r.protocol}{r.async ? ", asynchronous" : ""})</span>
              </span>
            ))}
            empty="No connections yet."
          />
        </Section>

        {project.flows.length > 0 && (
          <Section id="print-flows" title="Flows">
            {project.flows.map((flow) => (
              <div key={flow.id} className="mb-3">
                <h3 className="h6 mb-1">{flow.name}</h3>
                {flow.description && <p className="fs-xs text-muted-ar">{flow.description}</p>}
                <ol className="fs-xs">
                  {flow.steps.map((step, index) => (
                    <li key={index}>{step.caption}</li>
                  ))}
                </ol>
              </div>
            ))}
          </Section>
        )}

        <Section id="print-decisions" title="Decisions (ADRs)">
          {project.adrs.length === 0 ? (
            <p className="text-muted-ar fs-xs">No decisions recorded.</p>
          ) : (
            [...project.adrs]
              .sort((a, b) => a.number - b.number)
              .map((adr) => (
                <div key={adr.id} className="mb-3 avoid-break">
                  <h3 className="h6 mb-1">
                    ADR-{String(adr.number).padStart(3, "0")}: {adr.title} <span className={`status-badge status-${adr.status}`}>{adr.status}</span>
                  </h3>
                  {adr.context && (
                    <p className="fs-xs mb-1">
                      <strong>Context.</strong> {adr.context}
                    </p>
                  )}
                  {adr.problem && (
                    <p className="fs-xs mb-1">
                      <strong>Problem.</strong> {adr.problem}
                    </p>
                  )}
                  {adr.decision && (
                    <p className="fs-xs mb-1">
                      <strong>Decision.</strong> {adr.decision}
                    </p>
                  )}
                  {adr.consequences.positive.length + adr.consequences.negative.length > 0 && (
                    <p className="fs-xs mb-0">
                      <strong>Consequences.</strong> {[...adr.consequences.positive.map((c) => `+ ${c}`), ...adr.consequences.negative.map((c) => `− ${c}`)].join(" · ")}
                    </p>
                  )}
                </div>
              ))
          )}
        </Section>

        <Section id="print-risks" title="Risks and quality">
          <h3 className="h6">Risks</h3>
          {project.risks.length === 0 ? (
            <p className="text-muted-ar fs-xs">No risks recorded.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-top">
                <thead>
                  <tr>
                    <th scope="col">Risk</th>
                    <th scope="col">Likelihood</th>
                    <th scope="col">Impact</th>
                    <th scope="col">Score</th>
                    <th scope="col">Mitigation</th>
                  </tr>
                </thead>
                <tbody>
                  {sortRisksBySeverity(project.risks).map((risk) => (
                    <tr key={risk.id}>
                      <th scope="row" className="fw-semibold">
                        {risk.title}
                      </th>
                      <td className="fs-xs">{risk.likelihood}</td>
                      <td className="fs-xs">{risk.impact}</td>
                      <td className="fs-xs">{riskScore(risk)}/9</td>
                      <td className="fs-xs">{risk.mitigation || EMPTY}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 className="h6">Quality attributes</h3>
          <List
            items={project.qualityAttributes.map((q) => (
              <span key={q.id}>
                <strong>{q.name}:</strong> {q.score}/5. {q.note}
              </span>
            ))}
            empty="No quality attributes scored."
          />
        </Section>

        {ranked.length > 0 && (
          <Section id="print-alternatives" title="Alternatives considered">
            <p className="fs-xs text-muted-ar">Ranked with every criterion weighted equally. Cost figures are estimates and state their assumptions.</p>
            {ranked.map((row, index) => (
              <div key={row.alternative.id} className="mb-3 avoid-break">
                <h3 className="h6 mb-1">
                  {index + 1}. {row.alternative.name} {row.alternative.isCurrent && <span className="status-badge status-accepted">current</span>}
                </h3>
                {row.alternative.summary && <p className="fs-xs mb-1">{row.alternative.summary}</p>}
                <p className="fs-xs mb-1">
                  <strong>Score:</strong> {row.score.toFixed(1)}
                  {row.alternative.costEstimate ? ` · Cost estimate: ${row.alternative.costEstimate}` : ""}
                </p>
                {row.alternative.pros.length > 0 && (
                  <p className="fs-xs mb-1">
                    <strong>For.</strong> {row.alternative.pros.join(" · ")}
                  </p>
                )}
                {row.alternative.cons.length > 0 && (
                  <p className="fs-xs mb-0">
                    <strong>Against.</strong> {row.alternative.cons.join(" · ")}
                  </p>
                )}
              </div>
            ))}
          </Section>
        )}

        <footer className="pt-3 border-top">
          <Credits className="mb-0" />
        </footer>
      </article>
    </div>
  );
}
