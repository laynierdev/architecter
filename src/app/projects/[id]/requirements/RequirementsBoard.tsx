"use client";

import { useState } from "react";
import { addRequirement, answerQuestion, clearAnswer, mergeAnalysis, removeRequirement, removeTarget, setAssumptionStatus, unansweredQuestions, updateRequirement, upsertTarget, type RequirementKind } from "@/domain/requirements";
import { updateProjectInfo } from "@/domain/project";
import { MAX_ANALYSIS_TEXT_CHARS } from "@/ai/tasks";
import type { Priority, Requirement, RequirementsAnalysis, SourceDocument } from "@/domain/types";
import { DocumentUploadModal } from "./DocumentUploadModal";
import { SourceDocuments } from "./SourceDocuments";
import { AiNotice } from "@/components/ui/AiNotice";
import { Field, FormError, SelectField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { useAction } from "@/components/ui/useAction";
import { useLocale, useT, type Translate } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages";
import { useProject } from "@/state/ProjectContext";

const PRIORITY_LABELS: Record<Priority, MessageKey> = { must: "priority.must", should: "priority.should", could: "priority.could" };
const PRIORITY_VALUES: Priority[] = ["must", "should", "could"];
const priorityOptions = (t: Translate) => PRIORITY_VALUES.map((value) => ({ value, label: t(PRIORITY_LABELS[value]) }));

// Requirement list with add / edit / delete ------------------------------

function RequirementList({ title, kind }: { title: string; kind: RequirementKind }) {
  const t = useT();
  const { project, run } = useProject();
  const items = kind === "functional" ? project.functionalRequirements : project.nonFunctionalRequirements;
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [priority, setPriority] = useState<Priority>("should");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setEditing(null);
    setText("");
    setCategory("");
    setPriority("should");
    setError(null);
  };
  const startEdit = (r: Requirement) => {
    setEditing(r.id);
    setText(r.text);
    setPriority(r.priority);
    setCategory(r.category ?? "");
    setError(null);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = run((p) => (editing ? updateRequirement(p, editing, { text, priority, category }) : addRequirement(p, kind, { text, priority, category })));
    if (!result.ok) return setError(result.error);
    reset();
  };

  return (
    <section className="ar-card h-100" aria-label={title}>
      <div className="ar-card-header">
        <h2 className="h6 mb-0">{title}</h2>
        <span className="fs-xs text-muted-ar">{items.length}</span>
      </div>
      {items.length === 0 && <p className="ar-card-body text-muted-ar mb-0">{t("req.noneYet")}</p>}
      <ul className="list-group list-group-flush">
        {items.map((r) => (
          <li key={r.id} className="list-group-item d-flex flex-wrap justify-content-between gap-2">
            <span>
              {r.text}
              {r.category && <span className="badge text-bg-light border ms-2">{r.category}</span>}
            </span>
            <span className="d-flex gap-1 align-items-start">
              <span className="badge text-bg-light border">{t(PRIORITY_LABELS[r.priority])}</span>
              <ProvenanceBadge value={r.provenance} />
              <button type="button" className="btn btn-sm btn-link p-0 ms-1" aria-label={t("req.editLabel", { text: r.text })} onClick={() => startEdit(r)}><i className="bi bi-pencil" aria-hidden="true" /></button>
              <button type="button" className="btn btn-sm btn-link text-danger p-0" aria-label={t("req.deleteLabel", { text: r.text })} onClick={() => run((p) => removeRequirement(p, r.id))}><i className="bi bi-trash" aria-hidden="true" /></button>
            </span>
          </li>
        ))}
      </ul>
      <form className="ar-card-body border-top" onSubmit={submit}>
        <FormError message={error} />
        <div className="row g-2 align-items-end">
          <div className="col-12"><Field label={editing ? t("req.editRequirement") : t("req.addRequirement")} value={text} onChange={setText} /></div>
          <div className="col-6"><SelectField label={t("req.priority")} value={priority} onChange={setPriority} options={priorityOptions(t)} /></div>
          {kind === "nonFunctional" && <div className="col-6"><Field label={t("req.category")} value={category} onChange={setCategory} placeholder={t("req.categoryPlaceholder")} /></div>}
        </div>
        <div className="d-flex gap-2">
          <button className="btn btn-sm btn-primary" type="submit">{editing ? t("common.save") : t("common.add")}</button>
          {editing && <button type="button" className="btn btn-sm btn-outline-secondary" onClick={reset}>{t("common.cancel")}</button>}
        </div>
      </form>
    </section>
  );
}

// AI analysis review ----------------------------------------------------

interface PendingAnalysis {
  analysis: RequirementsAnalysis;
  /** What was analyzed, shown to the user (for example a file name). */
  source?: string;
  notice?: string;
}

function AnalysisReview({ analysis, source, notice, onClose }: PendingAnalysis & { onClose: () => void }) {
  const t = useT();
  const { run } = useProject();
  const groups = [
    { key: "functional", label: t("req.groupFunctional"), items: analysis.functional.map((x) => x.text), prov: "user" as const },
    { key: "nonFunctional", label: t("req.groupNonFunctional"), items: analysis.nonFunctional.map((x) => `${x.text} (${x.category})`), prov: "user" as const },
    { key: "targets", label: t("req.groupTargets"), items: analysis.targets.map((x) => `${x.label}: ${x.value}`), prov: "user" as const },
    { key: "assumptions", label: t("req.groupAssumptions"), items: analysis.assumptions.map((x) => x.text), prov: "assumption" as const },
    { key: "questions", label: t("req.groupQuestions"), items: analysis.questions.map((x) => x.question), prov: "question" as const },
  ] as const;

  const [checked, setChecked] = useState<Record<string, Set<number>>>(() =>
    Object.fromEntries(groups.map((g) => [g.key, new Set(g.items.map((_, i) => i))])),
  );
  const total = Object.values(checked).reduce((n, s) => n + s.size, 0);

  const toggle = (key: string, i: number) =>
    setChecked((c) => {
      const next = new Set(c[key]);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return { ...c, [key]: next };
    });

  const accept = () => {
    const pick = <T,>(key: string, list: T[]) => list.filter((_, i) => checked[key]?.has(i));
    const filtered: RequirementsAnalysis = {
      functional: pick("functional", analysis.functional),
      nonFunctional: pick("nonFunctional", analysis.nonFunctional),
      targets: pick("targets", analysis.targets),
      assumptions: pick("assumptions", analysis.assumptions),
      questions: pick("questions", analysis.questions),
    };
    run((p) => mergeAnalysis(p, filtered));
    onClose();
  };

  return (
    <Modal title={t("req.reviewTitle")} onClose={onClose} size="lg">
      {source && (
        <p className="mb-2">
          <i className="bi bi-file-earmark-text me-1" aria-hidden="true" />
          {t("req.extractedFrom")} <strong>{source}</strong>
        </p>
      )}
      {notice && (
        <div className="alert alert-warning py-2 fs-xs" role="status">
          {notice}
        </div>
      )}
      <AiNotice what="ai.whatAnalysis" />
      <p className="fs-xs text-muted-ar">{t("req.checkEveryItem")}</p>
      {total === 0 && analysis.functional.length + analysis.nonFunctional.length + analysis.targets.length + analysis.assumptions.length + analysis.questions.length === 0 && (
        <p className="text-muted-ar">{t("req.nothingExtracted")}</p>
      )}
      {groups.map((g) =>
        g.items.length === 0 ? null : (
          <section key={g.key} className="mb-3">
            <h3 className="h6 d-flex align-items-center gap-2">{g.label} <ProvenanceBadge value={g.prov} /></h3>
            <ul className="list-group">
              {g.items.map((item, i) => (
                <li key={i} className="list-group-item d-flex gap-2">
                  <input id={`${g.key}-${i}`} type="checkbox" className="form-check-input mt-1" checked={checked[g.key]?.has(i) ?? false} onChange={() => toggle(g.key, i)} />
                  <label htmlFor={`${g.key}-${i}`}>{item}</label>
                </li>
              ))}
            </ul>
          </section>
        ),
      )}
      <div className="d-flex gap-2 justify-content-end">
        <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t("req.discard")}</button>
        <button type="button" className="btn btn-primary" disabled={total === 0} onClick={accept}>{total === 1 ? t("req.addSelectedOne") : t("req.addSelected", { count: total })}</button>
      </div>
    </Modal>
  );
}

// Board -----------------------------------------------------------------

export function RequirementsBoard() {
  const t = useT();
  const locale = useLocale();
  const { project, run, ai } = useProject();
  const [brief, setBrief] = useState(project.description);
  const [pending, setPending] = useState<PendingAnalysis | null>(null);
  const [uploading, setUploading] = useState(false);
  const analyze = useAction();
  const [targetLabel, setTargetLabel] = useState("");
  const [targetValue, setTargetValue] = useState("");
  const [targetError, setTargetError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [questionError, setQuestionError] = useState<string | null>(null);

  /** What the project already knows, so the analysis does not ask for it again. */
  const knownContext = () =>
    [...project.targets.map((t) => `${t.label}: ${t.value}`), ...project.openQuestions.filter((q) => q.answer).map((q) => `${q.question} ${q.answer}`)].join("\n");

  const runAnalysis = async () => {
    // The description is saved first so the user's input is never silently discarded.
    run((p) => updateProjectInfo(p, { description: brief }));
    const result = await analyze.run(() => ai.analyzeRequirements({ text: brief, context: knownContext() }));
    if (result) setPending({ analysis: result });
  };

  /** Analyzes the text of an attached document. Results still go through the review step. */
  const analyzeDocument = async (doc: SourceDocument) => {
    const context = knownContext();
    const text = doc.extractedText.slice(0, MAX_ANALYSIS_TEXT_CHARS);
    const notice =
      doc.extractedText.length > MAX_ANALYSIS_TEXT_CHARS
        ? t("req.truncated", { shown: MAX_ANALYSIS_TEXT_CHARS.toLocaleString(locale), total: doc.extractedText.length.toLocaleString(locale) })
        : undefined;
    const result = await analyze.run(() => ai.analyzeRequirements({ text, context }));
    if (result) setPending({ analysis: result, source: doc.name, notice });
  };

  const suggestQuestions = async () => {
    const questions = await analyze.run(() => ai.suggestQuestions(project));
    if (questions) setPending({ analysis: { functional: [], nonFunctional: [], targets: [], assumptions: [], questions } });
  };

  return (
    <div className="ar-stack">
      <section className="ar-card" aria-label={t("req.descriptionLabel")}>
        <div className="ar-card-header">
          <h2 className="h6 mb-0">{t("req.descriptionLabel")}</h2>
          {ai.isMock && <span className="badge text-bg-warning">{t("req.mockBadge")}</span>}
        </div>
        <div className="ar-card-body">
          <Field label={t("req.briefLabel")} textarea rows={5} value={brief} onChange={setBrief} help={t("req.briefHelp")} />
          <FormError message={analyze.error} />
          <div className="d-flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={analyze.busy || brief.trim().length < 20} onClick={runAnalysis}>
              <i className="bi bi-stars me-1" aria-hidden="true" />{analyze.busy ? t("req.analyzing") : t("req.analyze")}
            </button>
            <button type="button" className="btn btn-outline-secondary" onClick={() => run((p) => updateProjectInfo(p, { description: brief }))} disabled={brief === project.description}>{t("req.saveDescription")}</button>
            <button type="button" className="btn btn-outline-secondary" disabled={analyze.busy} onClick={suggestQuestions}>{t("req.suggestQuestions")}</button>
            <button type="button" className="btn btn-outline-secondary" onClick={() => setUploading(true)}><i className="bi bi-file-earmark-arrow-up me-1" aria-hidden="true" />{t("req.uploadDocument")}</button>
          </div>
          {brief.trim().length < 20 && <p className="fs-xs text-muted-ar mt-2 mb-0">{t("req.tooShort")}</p>}
        </div>
      </section>

      <SourceDocuments busy={analyze.busy} onAdd={() => setUploading(true)} onAnalyze={(doc) => void analyzeDocument(doc)} />

      <div className="row g-3">
        <div className="col-12 col-xl-6"><RequirementList title={t("req.functionalTitle")} kind="functional" /></div>
        <div className="col-12 col-xl-6"><RequirementList title={t("req.nonFunctionalTitle")} kind="nonFunctional" /></div>
      </div>

      <section className="ar-card" aria-label={t("req.targetsLabel")}>
        <div className="ar-card-header"><h2 className="h6 mb-0">{t("req.targetsTitle")}</h2></div>
        {project.targets.length === 0 ? (
          <p className="ar-card-body text-muted-ar mb-0">{t("req.noTargets")}</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead><tr><th scope="col">{t("req.colMetric")}</th><th scope="col">{t("req.colValue")}</th><th scope="col">{t("req.colSource")}</th><th scope="col"><span className="visually-hidden">{t("req.colActions")}</span></th></tr></thead>
              <tbody>
                {project.targets.map((target) => (
                  <tr key={target.id}>
                    <th scope="row" className="fw-normal">{target.label}</th>
                    <td>{target.value}</td>
                    <td><ProvenanceBadge value={target.provenance} /></td>
                    <td className="text-end"><button type="button" className="btn btn-sm btn-link text-danger" aria-label={t("req.deleteTarget", { label: target.label })} onClick={() => run((p) => removeTarget(p, target.id))}><i className="bi bi-trash" aria-hidden="true" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <form
          className="ar-card-body border-top"
          onSubmit={(e) => {
            e.preventDefault();
            const result = run((p) => upsertTarget(p, targetLabel, targetValue));
            if (!result.ok) return setTargetError(result.error);
            setTargetError(null);
            setTargetLabel("");
            setTargetValue("");
          }}
        >
          <FormError message={targetError} />
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-5"><Field label={t("req.colMetric")} value={targetLabel} onChange={setTargetLabel} placeholder={t("req.metricPlaceholder")} /></div>
            <div className="col-12 col-md-5"><Field label={t("req.colValue")} value={targetValue} onChange={setTargetValue} placeholder={t("req.valuePlaceholder")} /></div>
            <div className="col-12 col-md-2 mb-3"><button className="btn btn-primary w-100" type="submit">{t("req.set")}</button></div>
          </div>
        </form>
      </section>

      <section className="ar-card" aria-label={t("req.assumptionsLabel")}>
        <div className="ar-card-header">
          <h2 className="h6 mb-0">{t("req.assumptionsTitle")}</h2>
          <span className="fs-xs text-muted-ar">{t("req.unconfirmed", { count: project.assumptions.filter((a) => a.status === "proposed").length })}</span>
        </div>
        {project.assumptions.length === 0 && <p className="ar-card-body text-muted-ar mb-0">{t("req.noAssumptions")}</p>}
        <ul className="list-group list-group-flush">
          {project.assumptions.map((a) => (
            <li key={a.id} className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className={a.status === "rejected" ? "text-decoration-line-through text-muted-ar" : ""}>{a.text}</span>
              <span className="d-flex gap-2 align-items-center">
                {a.status === "proposed" ? (
                  <>
                    <ProvenanceBadge value="assumption" />
                    <button type="button" className="btn btn-sm btn-outline-success" onClick={() => run((p) => setAssumptionStatus(p, a.id, "confirmed"))}>{t("req.confirm")}</button>
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => run((p) => setAssumptionStatus(p, a.id, "rejected"))}>{t("req.reject")}</button>
                  </>
                ) : (
                  <>
                    <span className={`status-badge ${a.status === "confirmed" ? "status-accepted" : "status-deprecated"}`}>{a.status === "confirmed" ? t("assumptionStatus.confirmed") : t("assumptionStatus.rejected")}</span>
                    <button type="button" className="btn btn-sm btn-link" onClick={() => run((p) => setAssumptionStatus(p, a.id, "proposed"))}>{t("req.undo")}</button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="ar-card" aria-label={t("req.questionsLabel")}>
        <div className="ar-card-header">
          <h2 className="h6 mb-0">{t("req.questionsTitle")}</h2>
          <span className="fs-xs text-muted-ar">{t("req.unanswered", { count: unansweredQuestions(project).length })}</span>
        </div>
        {project.openQuestions.length === 0 && <p className="ar-card-body text-muted-ar mb-0">{t("req.noQuestions")}</p>}
        <FormError message={questionError} />
        <ul className="list-group list-group-flush">
          {project.openQuestions.map((q) => (
            <li key={q.id} className="list-group-item">
              <div className="fw-semibold">{q.question}</div>
              {q.why && <div className="fs-xs text-muted-ar mb-2">{t("req.whyItMatters", { why: q.why })}</div>}
              {q.answer ? (
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <ProvenanceBadge value="user" />
                  <span>{q.answer}</span>
                  <button type="button" className="btn btn-sm btn-link" onClick={() => run((p) => clearAnswer(p, q.id))}>{t("req.change")}</button>
                </div>
              ) : (
                <form
                  className="d-flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const result = run((p) => answerQuestion(p, q.id, answers[q.id] ?? ""));
                    setQuestionError(result.ok ? null : result.error);
                    if (result.ok) setAnswers((s) => ({ ...s, [q.id]: "" }));
                  }}
                >
                  <label htmlFor={`ans-${q.id}`} className="visually-hidden">{t("req.answerLabel", { question: q.question })}</label>
                  <input id={`ans-${q.id}`} className="form-control form-control-sm" placeholder={t("req.answerPlaceholder")} value={answers[q.id] ?? ""} onChange={(e) => setAnswers((s) => ({ ...s, [q.id]: e.target.value }))} />
                  <button className="btn btn-sm btn-primary" type="submit">{t("common.save")}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>

      {pending && <AnalysisReview {...pending} onClose={() => setPending(null)} />}
      {uploading && (
        <DocumentUploadModal
          onClose={() => setUploading(false)}
          onAttached={(doc, analyzeNow) => {
            if (analyzeNow) void analyzeDocument(doc);
          }}
        />
      )}
    </div>
  );
}
