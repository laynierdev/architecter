"use client";

import { useMemo } from "react";
import Link from "next/link";
import { rankAlternatives } from "@/domain/comparison";
import { riskScore, sortRisksBySeverity } from "@/domain/risks";
import type { ComponentKind, Project } from "@/domain/types";
import { Credits } from "@/components/ui/Credits";
import { KIND_LABELS, PROVENANCE_LABELS } from "@/services/kindMeta";
import { toDiagramSvg } from "@/services/diagramSvg";
import { useT, type Translate } from "@/i18n/I18nProvider";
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

function List({ items, empty }: { items: React.ReactNode[]; empty: string }) {
  if (items.length === 0) return <p className="text-muted-ar fs-xs">{empty}</p>;
  return (
    <ul className="mb-3">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

function DiagramFigure({ project, t }: { project: Project; t: Translate }) {
  const source = useMemo(() => {
    if (project.components.length === 0) return null;
    const kindLabels = Object.fromEntries(Object.entries(KIND_LABELS).map(([kind, key]) => [kind, t(key)])) as Record<ComponentKind, string>;
    const svg = toDiagramSvg(project.components, project.relationships, { legend: true }, kindLabels);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [project.components, project.relationships, t]);

  if (!source) return <p className="text-muted-ar fs-xs">{t("print.noDiagram")}</p>;
  return (
    <figure className="print-figure mb-3">
      {/* An <img> keeps the diagram vector-sharp when printed, with no raw HTML injection. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- a data URL, not a file to optimise */}
      <img src={source} alt={t("print.diagramAlt", { name: project.name })} className="img-fluid" />
    </figure>
  );
}

export function PrintableDocument() {
  const t = useT();
  const { project } = useProject();
  const componentName = (id: string) => project.components.find((c) => c.id === id)?.name ?? id;
  const ranked = project.alternatives.length > 0 ? rankAlternatives(project.alternatives) : [];

  return (
    <div className="ar-main printable">
      <div className="print-toolbar d-flex flex-wrap gap-2 align-items-center mb-4">
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          <i className="bi bi-printer me-1" aria-hidden="true" />
          {t("print.print")}
        </button>
        <Link href={`/projects/${project.id}`} className="btn btn-outline-secondary">
          {t("print.back")}
        </Link>
        <span className="fs-xs text-muted-ar">{t("print.hint")}</span>
      </div>

      <article className="print-doc">
        <header className="mb-4">
          <h1 className="h2 mb-1">{project.name}</h1>
          {project.tagline && <p className="lead fs-6 text-muted-ar mb-2">{project.tagline}</p>}
          {project.description && <p className="mb-2">{project.description}</p>}
          <p className="fs-xs text-muted-ar mb-0">
            {t("print.summary", {
              components: project.components.length,
              relationships: project.relationships.length,
              adrs: project.adrs.length,
              risks: project.risks.length,
            })}
          </p>
        </header>

        <Section id="print-requirements" title={t("print.requirements")}>
          <h3 className="h6">{t("print.functional")}</h3>
          <List
            items={project.functionalRequirements.map((r) => (
              <span key={r.id}>
                {r.text} <span className="fs-xs text-muted-ar">({r.priority}, {t(PROVENANCE_LABELS[r.provenance]).toLowerCase()})</span>
              </span>
            ))}
            empty={t("print.noFunctional")}
          />

          <h3 className="h6">{t("print.nonFunctional")}</h3>
          <List
            items={project.nonFunctionalRequirements.map((r) => (
              <span key={r.id}>
                {r.text} <span className="fs-xs text-muted-ar">({r.category ?? "general"}, {r.priority}, {t(PROVENANCE_LABELS[r.provenance]).toLowerCase()})</span>
              </span>
            ))}
            empty={t("print.noNonFunctional")}
          />

          <h3 className="h6">{t("print.targets")}</h3>
          <List
            items={project.targets.map((target) => (
              <span key={target.id}>
                <strong>{target.label}:</strong> {target.value} <span className="fs-xs text-muted-ar">({t(PROVENANCE_LABELS[target.provenance]).toLowerCase()})</span>
              </span>
            ))}
            empty={t("print.noTargets")}
          />

          <h3 className="h6">{t("print.assumptions")}</h3>
          <List
            items={project.assumptions.map((a) => (
              <span key={a.id}>
                {a.text} <span className="fs-xs text-muted-ar">({a.status})</span>
              </span>
            ))}
            empty={t("print.noAssumptions")}
          />

          <h3 className="h6">{t("print.openQuestions")}</h3>
          <List
            items={project.openQuestions.map((q) => (
              <span key={q.id}>
                {q.question} {q.answer ? <strong>→ {q.answer}</strong> : <span className="fs-xs text-muted-ar">{t("print.unanswered")}</span>}
              </span>
            ))}
            empty={t("print.noQuestions")}
          />
        </Section>

        <Section id="print-architecture" title={t("print.architecture")}>
          {project.architectureStyle && (
            <p className="mb-1">
              <strong>{t("print.style")}</strong> {project.architectureStyle}
            </p>
          )}
          {project.styleJustification && <p>{project.styleJustification}</p>}
          <DiagramFigure project={project} t={t} />

          <h3 className="h6">{t("print.components")}</h3>
          {project.components.length === 0 ? (
            <p className="text-muted-ar fs-xs">{t("print.noComponents")}</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-top">
                <thead>
                  <tr>
                    <th scope="col">{t("print.colComponent")}</th>
                    <th scope="col">{t("print.colKind")}</th>
                    <th scope="col">{t("print.colTechnology")}</th>
                    <th scope="col">{t("print.colResponsibilities")}</th>
                    <th scope="col">{t("print.colIfItFails")}</th>
                  </tr>
                </thead>
                <tbody>
                  {project.components.map((c) => (
                    <tr key={c.id}>
                      <th scope="row" className="fw-semibold">
                        {c.name}
                        <span className="d-block fs-xs fw-normal text-muted-ar">{t(PROVENANCE_LABELS[c.provenance])}</span>
                      </th>
                      <td className="fs-xs">{t(KIND_LABELS[c.kind])}</td>
                      <td className="fs-xs">{c.technology || EMPTY}</td>
                      <td className="fs-xs">{c.responsibilities.length > 0 ? c.responsibilities.join("; ") : c.description || EMPTY}</td>
                      <td className="fs-xs">{c.failureMode || EMPTY}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 className="h6">{t("print.connections")}</h3>
          <List
            items={project.relationships.map((r) => (
              <span key={r.id}>
                {componentName(r.source)} {r.async ? "⇢" : "→"} {componentName(r.target)}: {r.label} <span className="fs-xs text-muted-ar">({r.protocol}{r.async ? t("print.asynchronous") : ""})</span>
              </span>
            ))}
            empty={t("print.noConnections")}
          />
        </Section>

        {project.flows.length > 0 && (
          <Section id="print-flows" title={t("print.flows")}>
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

        <Section id="print-decisions" title={t("print.decisions")}>
          {project.adrs.length === 0 ? (
            <p className="text-muted-ar fs-xs">{t("print.noDecisions")}</p>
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
                      <strong>{t("print.context")}</strong> {adr.context}
                    </p>
                  )}
                  {adr.problem && (
                    <p className="fs-xs mb-1">
                      <strong>{t("print.problem")}</strong> {adr.problem}
                    </p>
                  )}
                  {adr.decision && (
                    <p className="fs-xs mb-1">
                      <strong>{t("print.decision")}</strong> {adr.decision}
                    </p>
                  )}
                  {adr.consequences.positive.length + adr.consequences.negative.length > 0 && (
                    <p className="fs-xs mb-0">
                      <strong>{t("print.consequences")}</strong> {[...adr.consequences.positive.map((c) => `+ ${c}`), ...adr.consequences.negative.map((c) => `− ${c}`)].join(" · ")}
                    </p>
                  )}
                </div>
              ))
          )}
        </Section>

        <Section id="print-risks" title={t("print.risksAndQuality")}>
          <h3 className="h6">{t("print.risks")}</h3>
          {project.risks.length === 0 ? (
            <p className="text-muted-ar fs-xs">{t("print.noRisks")}</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-top">
                <thead>
                  <tr>
                    <th scope="col">{t("print.colRisk")}</th>
                    <th scope="col">{t("print.colLikelihood")}</th>
                    <th scope="col">{t("print.colImpact")}</th>
                    <th scope="col">{t("print.colScore")}</th>
                    <th scope="col">{t("print.colMitigation")}</th>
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

          <h3 className="h6">{t("print.qualityAttributes")}</h3>
          <List
            items={project.qualityAttributes.map((q) => (
              <span key={q.id}>
                <strong>{q.name}:</strong> {q.score}/5. {q.note}
              </span>
            ))}
            empty={t("print.noQuality")}
          />
        </Section>

        {ranked.length > 0 && (
          <Section id="print-alternatives" title={t("print.alternatives")}>
            <p className="fs-xs text-muted-ar">{t("print.alternativesHint")}</p>
            {ranked.map((row, index) => (
              <div key={row.alternative.id} className="mb-3 avoid-break">
                <h3 className="h6 mb-1">
                  {index + 1}. {row.alternative.name} {row.alternative.isCurrent && <span className="status-badge status-accepted">{t("print.current")}</span>}
                </h3>
                {row.alternative.summary && <p className="fs-xs mb-1">{row.alternative.summary}</p>}
                <p className="fs-xs mb-1">
                  <strong>{t("print.score")}</strong> {row.score.toFixed(1)}
                  {row.alternative.costEstimate ? t("print.costEstimate", { value: row.alternative.costEstimate }) : ""}
                </p>
                {row.alternative.pros.length > 0 && (
                  <p className="fs-xs mb-1">
                    <strong>{t("print.for")}</strong> {row.alternative.pros.join(" · ")}
                  </p>
                )}
                {row.alternative.cons.length > 0 && (
                  <p className="fs-xs mb-0">
                    <strong>{t("print.against")}</strong> {row.alternative.cons.join(" · ")}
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
