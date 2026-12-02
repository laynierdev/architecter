"use client";

import Link from "next/link";
import { findIssues } from "@/domain/architecture";
import { unansweredQuestions } from "@/domain/requirements";
import { riskBand, riskScore } from "@/domain/risks";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { useT } from "@/i18n/I18nProvider";
import { useProject } from "@/state/ProjectContext";

export function OverviewView() {
  const t = useT();
  const { project } = useProject();
  const base = `/projects/${project.id}`;

  const unconfirmedAssumptions = project.assumptions.filter((a) => a.status === "proposed").length;
  const openQuestions = unansweredQuestions(project).length;
  const highRisks = project.risks.filter((r) => riskBand(riskScore(r)) === "high").length;
  const warnings = findIssues(project).filter((i) => i.severity === "warning").length;
  const weakest = [...project.qualityAttributes].sort((a, b) => a.score - b.score)[0];
  const hasRequirements = project.functionalRequirements.length + project.nonFunctionalRequirements.length > 0;

  const stats = [
    { label: t("overview.statComponents"), value: project.components.length },
    { label: t("overview.statConnections"), value: project.relationships.length },
    { label: t("overview.statDecisions"), value: project.adrs.length },
    { label: t("overview.statHighRisks"), value: highRisks },
  ];

  // Next steps are derived from the real state of the project.
  const next: { href: string; icon: string; text: string; why: string }[] = [];
  if (!hasRequirements) next.push({ href: "requirements", icon: "bi-list-check", text: t("overview.nextRequirements"), why: t("overview.nextRequirementsWhy") });
  if (openQuestions > 0)
    next.push({
      href: "requirements",
      icon: "bi-chat-left-dots",
      text: openQuestions === 1 ? t("overview.nextQuestionsOne") : t("overview.nextQuestions", { count: openQuestions }),
      why: t("overview.nextQuestionsWhy"),
    });
  if (unconfirmedAssumptions > 0)
    next.push({
      href: "requirements",
      icon: "bi-question-diamond",
      text: unconfirmedAssumptions === 1 ? t("overview.nextAssumptionsOne") : t("overview.nextAssumptions", { count: unconfirmedAssumptions }),
      why: t("overview.nextAssumptionsWhy"),
    });
  if (project.components.length === 0 && hasRequirements)
    next.push({ href: "architecture", icon: "bi-diagram-3", text: t("overview.nextArchitecture"), why: t("overview.nextArchitectureWhy") });
  if (warnings > 0)
    next.push({
      href: "architecture",
      icon: "bi-exclamation-triangle",
      text: warnings === 1 ? t("overview.nextWarningsOne") : t("overview.nextWarnings", { count: warnings }),
      why: t("overview.nextWarningsWhy"),
    });
  if (project.components.length > 0 && project.alternatives.length === 0)
    next.push({ href: "compare", icon: "bi-columns-gap", text: t("overview.nextAlternative"), why: t("overview.nextAlternativeWhy") });
  if (project.components.length > 0 && project.risks.length === 0)
    next.push({ href: "risks", icon: "bi-shield-exclamation", text: t("overview.nextRisks"), why: t("overview.nextRisksWhy") });
  if (weakest && weakest.score <= 2)
    next.push({
      href: "risks",
      icon: "bi-activity",
      text: t("overview.nextQuality", { name: weakest.name.toLowerCase() }),
      why: t("overview.nextQualityWhy", { score: weakest.score }),
    });
  if (project.components.length > 0 && project.adrs.length === 0)
    next.push({ href: "adrs", icon: "bi-journal-text", text: t("overview.nextAdr"), why: t("overview.nextAdrWhy") });

  return (
    <div className="ar-main">
      <PageHeader
        title={project.name}
        description={project.description || t("overview.noDescription")}
        actions={
          <Link className="btn btn-primary" href={`${base}/architecture`}>
            <i className="bi bi-diagram-3 me-1" aria-hidden="true" />
            {t("overview.openArchitecture")}
          </Link>
        }
      />

      <div className="row g-3 mb-4">
        {stats.map((s) => (
          <div key={s.label} className="col-6 col-lg-3">
            <div className="ar-card ar-card-body stat-tile">
              <div className="stat-value">{s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-12 col-xl-7">
          <section className="ar-card h-100" aria-labelledby="proposal-h">
            <div className="ar-card-header">
              <h2 id="proposal-h" className="h6 mb-0">
                {t("overview.proposalTitle")}
              </h2>
              {project.architectureStyle && <ProvenanceBadge value="recommendation" />}
            </div>
            <div className="ar-card-body">
              {project.architectureStyle ? (
                <>
                  <h3 className="h5">{project.architectureStyle}</h3>
                  <p>{project.styleJustification}</p>
                  <p className="fs-xs text-muted-ar mb-0">{t("overview.proposalCaveat")}</p>
                </>
              ) : (
                <p className="text-muted-ar mb-0">{t("overview.noProposal")}</p>
              )}
            </div>
          </section>
        </div>
        <div className="col-12 col-xl-5">
          <section className="ar-card h-100" aria-labelledby="next-h">
            <div className="ar-card-header">
              <h2 id="next-h" className="h6 mb-0">
                {t("overview.nextTitle")}
              </h2>
            </div>
            {next.length === 0 ? (
              <p className="ar-card-body text-success mb-0">
                <i className="bi bi-check-circle me-1" aria-hidden="true" />
                {t("overview.nothingPending")}
              </p>
            ) : (
              <ul className="list-group list-group-flush">
                {next.map((s) => (
                  <li key={s.text} className="list-group-item">
                    <Link href={`${base}/${s.href}`} className="d-flex gap-3 text-reset">
                      <i className={`bi ${s.icon} fs-5 text-primary`} aria-hidden="true" />
                      <span>
                        <span className="fw-semibold d-block">{s.text}</span>
                        <span className="fs-xs text-muted-ar">{s.why}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
