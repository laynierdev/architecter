"use client";

import { useState } from "react";
import { allowedStatuses, changeAdrStatus, createAdr, removeAdr, supersedeAdr, updateAdr } from "@/domain/adr";
import { adrToMarkdown, adrsToMarkdown } from "@/domain/exchange";
import type { Adr, AdrDraft, AdrStatus } from "@/domain/types";
import { cleanLines, Field, FormError, LinesField, SelectField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { downloadText, slug } from "@/components/ui/download";
import { useAction } from "@/components/ui/useAction";
import { useT } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages";
import { useProject } from "@/state/ProjectContext";

const adrCode = (n: number) => `ADR-${String(n).padStart(3, "0")}`;

const STATUS_LABELS: Record<AdrStatus, MessageKey> = {
  proposed: "adrStatus.proposed",
  accepted: "adrStatus.accepted",
  superseded: "adrStatus.superseded",
  deprecated: "adrStatus.deprecated",
};

const toLines = (alts: Adr["alternatives"]) => alts.map((a) => (a.reason ? `${a.name}: ${a.reason}` : a.name));
const fromLines = (lines: string[]): Adr["alternatives"] =>
  cleanLines(lines).map((line) => {
    const i = line.indexOf(":");
    return i === -1 ? { name: line, reason: "" } : { name: line.slice(0, i).trim(), reason: line.slice(i + 1).trim() };
  });

function AdrForm({ initial, onClose, onSaved }: { initial?: Adr; onClose: () => void; onSaved: (id?: string) => void }) {
  const t = useT();
  const { project, run, ai } = useProject();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [context, setContext] = useState(initial?.context ?? "");
  const [problem, setProblem] = useState(initial?.problem ?? "");
  const [decision, setDecision] = useState(initial?.decision ?? "");
  const [alternatives, setAlternatives] = useState(initial ? toLines(initial.alternatives) : []);
  const [positive, setPositive] = useState(initial?.consequences.positive ?? []);
  const [negative, setNegative] = useState(initial?.consequences.negative ?? []);
  const [componentId, setComponentId] = useState(project.components[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const draft = useAction();

  const fillFromComponent = async () => {
    const d: AdrDraft | undefined = await draft.run(() => ai.suggestAdr(project, { topic: title || t("adr.defaultTopic"), componentId: componentId || undefined }));
    if (!d) return;
    setTitle(d.title);
    setContext(d.context);
    setProblem(d.problem);
    setDecision(d.decision);
    setAlternatives(toLines(d.alternatives));
    setPositive(d.consequences.positive);
    setNegative(d.consequences.negative);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const values = { title, context, problem, decision, alternatives: fromLines(alternatives), consequences: { positive: cleanLines(positive), negative: cleanLines(negative) } };
    const result = run((p) => (initial ? updateAdr(p, initial.id, values) : createAdr(p, { ...values, status: "proposed" })));
    if (!result.ok) return setError(result.error);
    onSaved(initial?.id);
    onClose();
  };

  return (
    <Modal title={initial ? t("adr.editTitle", { code: adrCode(initial.number) }) : t("adr.newTitle")} onClose={onClose} size="lg">
      <form onSubmit={submit}>
        <FormError message={error ?? draft.error} />
        {!initial && project.components.length > 0 && (
          <div className="ar-card ar-card-body bg-light mb-3">
            <div className="d-flex flex-wrap gap-2 align-items-end">
              <div className="flex-grow-1">
                <SelectField label={t("adr.draftFrom")} value={componentId} onChange={setComponentId} options={project.components.map((c) => ({ value: c.id, label: c.name }))} />
              </div>
              <button type="button" className="btn btn-outline-primary mb-3" disabled={draft.busy} onClick={fillFromComponent}>
                <i className="bi bi-stars me-1" aria-hidden="true" />{draft.busy ? t("adr.drafting") : t("adr.fillDraft")}
                {ai.isMock && <span className="badge text-bg-warning ms-1">{t("common.mock")}</span>}
              </button>
            </div>
            <p className="fs-xs text-muted-ar mb-0">{t("adr.draftHint")}</p>
          </div>
        )}
        <Field label={t("adr.title")} value={title} onChange={setTitle} required />
        <Field label={t("adr.context")} textarea value={context} onChange={setContext} />
        <Field label={t("adr.problem")} textarea value={problem} onChange={setProblem} />
        <Field label={t("adr.decision")} textarea value={decision} onChange={setDecision} />
        <LinesField label={t("adr.alternatives")} value={alternatives} onChange={setAlternatives} help={t("adr.alternativesHelp")} />
        <div className="row">
          <div className="col-md-6"><LinesField label={t("adr.positive")} value={positive} onChange={setPositive} /></div>
          <div className="col-md-6"><LinesField label={t("adr.negative")} value={negative} onChange={setNegative} /></div>
        </div>
        <div className="d-flex gap-2 justify-content-end">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t("common.cancel")}</button>
          <button type="submit" className="btn btn-primary">{initial ? t("modals.saveChanges") : t("adr.create")}</button>
        </div>
      </form>
    </Modal>
  );
}

export function AdrWorkspace() {
  const t = useT();
  const { project, run } = useProject();
  const [selectedChoice, setSelectedId] = useState("");
  const [form, setForm] = useState<{ initial?: Adr } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const adrs = [...project.adrs].sort((a, b) => a.number - b.number);
  const adr = adrs.find((a) => a.id === selectedChoice) ?? adrs[0];
  const supersedable = adrs.filter((a) => a.id !== adr?.id && a.status !== "deprecated");

  const act = (operation: Parameters<typeof run>[0]) => {
    const result = run(operation);
    setError(result.ok ? null : result.error);
  };

  const newButton = (
    <button type="button" className="btn btn-primary" onClick={() => setForm({})}>
      <i className="bi bi-plus-lg me-1" aria-hidden="true" />{t("adr.new")}
    </button>
  );

  if (adrs.length === 0 || !adr) {
    return (
      <div className="ar-card ar-card-body text-center py-5">
        <i className="bi bi-journal-text fs-1 text-muted-ar" aria-hidden="true" />
        <h2 className="h5 mt-2">{t("adr.emptyTitle")}</h2>
        <p className="text-muted-ar">{t("adr.emptyBody")}</p>
        <div>{newButton}</div>
        {form && <AdrForm initial={form.initial} onClose={() => setForm(null)} onSaved={() => undefined} />}
      </div>
    );
  }

  return (
    <div className="row g-3">
      <div className="col-12 col-lg-4">
        <div className="d-flex gap-2 mb-3">
          {newButton}
          <button type="button" className="btn btn-outline-secondary" onClick={() => downloadText(`${slug(project.name)}-adrs.md`, adrsToMarkdown(project), "text/markdown")}>
            <i className="bi bi-download me-1" aria-hidden="true" />{t("adr.exportAll")}
          </button>
        </div>
        <div className="ar-card" role="list" aria-label={t("adr.listLabel")}>
          {adrs.map((a) => (
            <button key={a.id} type="button" role="listitem" className={`btn text-start w-100 rounded-0 border-0 border-bottom p-3 ${a.id === adr.id ? "bg-primary-subtle" : ""}`} aria-current={a.id === adr.id} onClick={() => setSelectedId(a.id)}>
              <div className="fs-xs text-muted-ar">{adrCode(a.number)}</div>
              <div className="fw-semibold mb-1">{a.title}</div>
              <span className={`status-badge status-${a.status}`}>{t(STATUS_LABELS[a.status])}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="col-12 col-lg-8">
        <article className="ar-card" aria-labelledby="adr-title">
          <div className="ar-card-header">
            <h2 id="adr-title" className="h6 mb-0">{adrCode(adr.number)}: {adr.title}</h2>
            <span className="d-flex gap-1">
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => downloadText(`${adrCode(adr.number).toLowerCase()}.md`, adrToMarkdown(adr), "text/markdown")}>
                <i className="bi bi-download" aria-hidden="true" /><span className="visually-hidden">{t("adr.downloadMarkdown")}</span>
              </button>
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setForm({ initial: adr })}>
                <i className="bi bi-pencil me-1" aria-hidden="true" />{t("common.edit")}
              </button>
              <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => act((p) => removeAdr(p, adr.id))}>
                <i className="bi bi-trash me-1" aria-hidden="true" />{t("common.delete")}
              </button>
            </span>
          </div>
          <div className="ar-card-body">
            <FormError message={error} />
            <div className="mb-3 d-flex flex-wrap align-items-center gap-3">
              <div className="d-flex align-items-center gap-2">
                <label htmlFor="adr-status" className="mb-0 fw-semibold">{t("adr.status")}</label>
                <select id="adr-status" className="form-select form-select-sm" style={{ width: "auto" }} value={adr.status} onChange={(e) => act((p) => changeAdrStatus(p, adr.id, e.target.value as AdrStatus))}>
                  {allowedStatuses(adr.status).map((value) => <option key={value} value={value}>{t(STATUS_LABELS[value])}</option>)}
                </select>
              </div>
              {adr.status === "accepted" && supersedable.length > 0 && (
                <div className="d-flex align-items-center gap-2 min-w-0 mw-100">
                  <label htmlFor="adr-supersede" className="mb-0 fs-xs">{t("adr.supersededByLabel")}</label>
                  <select id="adr-supersede" className="form-select form-select-sm" style={{ width: "auto", maxWidth: "100%", minWidth: 0 }} value="" onChange={(e) => e.target.value && act((p) => supersedeAdr(p, adr.id, e.target.value))}>
                    <option value="">{t("adr.choose")}</option>
                    {supersedable.map((a) => <option key={a.id} value={a.id}>{adrCode(a.number)}: {a.title}</option>)}
                  </select>
                </div>
              )}
              {adr.supersededBy && <span className="fs-xs text-muted-ar">{t("adr.supersededBy", { code: adrCode(project.adrs.find((a) => a.id === adr.supersededBy)?.number ?? 0) })}</span>}
            </div>
            <p className="fs-xs text-muted-ar">{t("adr.lifecycle")}</p>

            <h3 className="h6">{t("adr.context")}</h3><p>{adr.context || <em className="text-muted-ar">{t("adr.notProvided")}</em>}</p>
            <h3 className="h6">{t("adr.problem")}</h3><p>{adr.problem || <em className="text-muted-ar">{t("adr.notProvided")}</em>}</p>
            <h3 className="h6">{t("adr.decision")}</h3><p>{adr.decision || <em className="text-muted-ar">{t("adr.notProvided")}</em>}</p>
            <h3 className="h6">{t("adr.alternatives")}</h3>
            {adr.alternatives.length === 0 ? <p className="text-muted-ar">{t("common.noneRecorded")}</p> : (
              <ul className="ps-3">{adr.alternatives.map((alt) => <li key={alt.name}><strong>{alt.name}</strong>{alt.reason && <>: {alt.reason}</>}</li>)}</ul>
            )}
            <div className="row">
              <div className="col-md-6">
                <h3 className="h6 text-success">{t("adr.positive")}</h3>
                <ul className="ps-3">{adr.consequences.positive.map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
              <div className="col-md-6">
                <h3 className="h6 text-danger">{t("adr.negative")}</h3>
                <ul className="ps-3">{adr.consequences.negative.map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            </div>
          </div>
        </article>
      </div>
      {form && <AdrForm initial={form.initial} onClose={() => setForm(null)} onSaved={(id) => id && setSelectedId(id)} />}
    </div>
  );
}
