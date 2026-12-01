"use client";

import { useState } from "react";
import { compareAlternatives, CRITERIA, DEFAULT_WEIGHTS, rankAlternatives } from "@/domain/comparison";
import { addAlternative, removeAlternative, updateAlternative } from "@/domain/quality";
import type { Alternative, CriterionId, CriterionWeights } from "@/domain/types";
import { AiNotice } from "@/components/ui/AiNotice";
import { cleanLines, Field, FormError, LinesField } from "@/components/ui/Fields";
import { useAction } from "@/components/ui/useAction";
import type { AlternativeDraft } from "@/domain/types";
import { Modal } from "@/components/ui/Modal";
import { useT, type Translate } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages";
import { useProject } from "@/state/ProjectContext";

const LABELS: Record<CriterionId, { label: MessageKey; hint: MessageKey }> = {
  complexity: { label: "criterion.complexity", hint: "criterion.complexityHint" },
  scalability: { label: "criterion.scalability", hint: "criterion.scalabilityHint" },
  reliability: { label: "criterion.reliability", hint: "criterion.reliabilityHint" },
  operations: { label: "criterion.operations", hint: "criterion.operationsHint" },
  cost: { label: "criterion.cost", hint: "criterion.costHint" },
  fit: { label: "criterion.fit", hint: "criterion.fitHint" },
};

function Dots({ value, t }: { value: number; t: Translate }) {
  return (
    <span className="rating-dots" role="img" aria-label={t("compare.outOfFive", { value })}>
      {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= value ? "on" : ""} />)}
    </span>
  );
}

function AlternativeForm({ initial, onClose }: { initial?: Alternative; onClose: () => void }) {
  const t = useT();
  const { run } = useProject();
  const [name, setName] = useState(initial?.name ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [ratings, setRatings] = useState(initial?.ratings ?? { complexity: 3, scalability: 3, reliability: 3, operations: 3, cost: 3, fit: 3 });
  const [pros, setPros] = useState(initial?.pros ?? []);
  const [cons, setCons] = useState(initial?.cons ?? []);
  const [costEstimate, setCostEstimate] = useState(initial?.costEstimate ?? "");
  const [costAssumptions, setCostAssumptions] = useState(initial?.costAssumptions ?? "");
  const [fitVerdict, setFitVerdict] = useState(initial?.fitVerdict ?? "");
  const [isCurrent, setCurrent] = useState(initial?.isCurrent ?? false);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const values = { name, summary, ratings, pros: cleanLines(pros), cons: cleanLines(cons), costEstimate, costAssumptions, fitVerdict, isCurrent };
    const result = run((p) => (initial ? updateAlternative(p, initial.id, values) : addAlternative(p, values)));
    if (!result.ok) return setError(result.error);
    onClose();
  };

  return (
    <Modal title={initial ? t("compare.editAlternative", { name: initial.name }) : t("compare.addAlternative")} onClose={onClose} size="lg">
      <form onSubmit={submit}>
        <FormError message={error} />
        <Field label={t("compare.name")} value={name} onChange={setName} required />
        <Field label={t("compare.summary")} textarea value={summary} onChange={setSummary} />
        <fieldset className="mb-3">
          <legend className="form-label fw-semibold fs-6">{t("compare.ratingsLegend")}</legend>
          <div className="row g-2">
            {CRITERIA.map((c) => (
              <div className="col-6 col-md-4" key={c}>
                <label htmlFor={`rate-${c}`} className="form-label fs-xs mb-1">{t("compare.ratingLabel", { label: t(LABELS[c].label), value: ratings[c] })}</label>
                <input id={`rate-${c}`} type="range" min={1} max={5} className="form-range" value={ratings[c]} onChange={(e) => setRatings((r) => ({ ...r, [c]: Number(e.target.value) }))} />
              </div>
            ))}
          </div>
        </fieldset>
        <div className="row">
          <div className="col-md-6"><LinesField label={t("compare.advantages")} value={pros} onChange={setPros} /></div>
          <div className="col-md-6"><LinesField label={t("compare.disadvantages")} value={cons} onChange={setCons} /></div>
          <div className="col-md-6"><Field label={t("compare.costEstimate")} value={costEstimate} onChange={setCostEstimate} placeholder={t("compare.costPlaceholder")} /></div>
          <div className="col-md-6"><Field label={t("compare.costAssumptions")} value={costAssumptions} onChange={setCostAssumptions} help={t("compare.costAssumptionsHelp")} /></div>
        </div>
        <Field label={t("compare.suitability")} textarea value={fitVerdict} onChange={setFitVerdict} />
        <div className="form-check mb-3">
          <input id="alt-current" type="checkbox" className="form-check-input" checked={isCurrent} onChange={(e) => setCurrent(e.target.checked)} />
          <label htmlFor="alt-current" className="form-check-label">{t("compare.isCurrent")}</label>
        </div>
        <div className="d-flex gap-2 justify-content-end">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t("common.cancel")}</button>
          <button type="submit" className="btn btn-primary">{initial ? t("modals.saveChanges") : t("compare.addAlternative")}</button>
        </div>
      </form>
    </Modal>
  );
}

function SuggestionsReview({ drafts, onClose }: { drafts: AlternativeDraft[]; onClose: () => void }) {
  const t = useT();
  const { project, run } = useProject();
  const known = new Set(project.alternatives.map((a) => a.name.trim().toLowerCase()));
  const fresh = drafts.filter((d) => !known.has(d.name.trim().toLowerCase()));
  const [selected, setSelected] = useState<Set<number>>(() => new Set(fresh.map((_, i) => i)));
  const [error, setError] = useState<string | null>(null);

  const toggle = (i: number) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const add = () => {
    for (const draft of fresh.filter((_, i) => selected.has(i))) {
      const result = run((p) => addAlternative(p, draft));
      if (!result.ok) return setError(result.error);
    }
    onClose();
  };

  return (
    <Modal title={t("compare.suggestedTitle")} onClose={onClose} size="lg">
      <AiNotice what="ai.whatSuggestions" />
      <p className="fs-xs text-muted-ar">{t("compare.suggestedHint")}</p>
      <FormError message={error} />
      {fresh.length === 0 ? (
        <p className="text-muted-ar">{t("compare.nothingNew")}</p>
      ) : (
        <ul className="list-group mb-3">
          {fresh.map((d, i) => (
            <li key={d.name} className="list-group-item d-flex gap-2">
              <input id={`alt-s-${i}`} type="checkbox" className="form-check-input mt-1" checked={selected.has(i)} onChange={() => toggle(i)} />
              <label htmlFor={`alt-s-${i}`}>
                <span className="fw-semibold d-block">{d.name}</span>
                <span className="fs-xs text-muted-ar d-block">{d.summary}</span>
                <span className="fs-xs d-block mt-1">{d.fitVerdict}</span>
                {d.costEstimate && (
                  <span className="fs-xs d-block text-muted-ar">{t("compare.draftCost", { cost: d.costEstimate, assumptions: d.costAssumptions })}</span>
                )}
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="d-flex gap-2 justify-content-end">
        <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t("risks.close")}</button>
        <button type="button" className="btn btn-primary" disabled={selected.size === 0 || fresh.length === 0} onClick={add}>
          {t("risks.addSelected", { count: selected.size })}
        </button>
      </div>
    </Modal>
  );
}

export function CompareView() {
  const t = useT();
  const { project, run, ai } = useProject();
  const { alternatives } = project;
  const [drafts, setDrafts] = useState<AlternativeDraft[] | null>(null);
  const suggest = useAction();
  const [aChoice, setAId] = useState("");
  const [bChoice, setBId] = useState("");
  const [weights, setWeights] = useState<CriterionWeights>(DEFAULT_WEIGHTS);
  const [form, setForm] = useState<{ initial?: Alternative } | null>(null);

  const aId = alternatives.some((x) => x.id === aChoice) ? aChoice : (alternatives[0]?.id ?? "");
  const bId = alternatives.some((x) => x.id === bChoice) ? bChoice : (alternatives[1]?.id ?? alternatives[0]?.id ?? "");
  const a = alternatives.find((x) => x.id === aId);
  const b = alternatives.find((x) => x.id === bId);
  const allZero = CRITERIA.every((c) => weights[c] === 0);

  const addButton = (
    <span className="d-inline-flex gap-2">
      <button
        type="button"
        className="btn btn-outline-primary"
        disabled={suggest.busy}
        onClick={async () => {
          const r = await suggest.run(() => ai.suggestAlternatives(project));
          if (r) setDrafts(r);
        }}
      >
        <i className="bi bi-stars me-1" aria-hidden="true" />
        {suggest.busy ? t("common.thinking") : t("compare.suggest")}
        {ai.isMock && <span className="badge text-bg-warning ms-1">{t("common.mock")}</span>}
      </button>
      <button type="button" className="btn btn-primary" onClick={() => setForm({})}>
        <i className="bi bi-plus-lg me-1" aria-hidden="true" />{t("compare.addAlternative")}
      </button>
    </span>
  );
  const suggestionError = suggest.error ? (
    <div className="alert alert-danger py-2 fs-xs" role="alert">
      {suggest.error}
    </div>
  ) : null;
  const suggestionsModal = drafts ? <SuggestionsReview drafts={drafts} onClose={() => setDrafts(null)} /> : null;

  if (alternatives.length === 0) {
    return (
      <div className="ar-card ar-card-body text-center py-5">
        <i className="bi bi-columns-gap fs-1 text-muted-ar" aria-hidden="true" />
        <h2 className="h5 mt-2">{t("compare.emptyTitle")}</h2>
        <p className="text-muted-ar">{t("compare.emptyBody")}</p>
        <div>{addButton}</div>
        {suggestionError}
        {suggestionsModal}
        {form && <AlternativeForm initial={form.initial} onClose={() => setForm(null)} />}
      </div>
    );
  }

  const result = a && b && !allZero ? compareAlternatives(a, b, weights) : null;
  const ranking = allZero ? [] : rankAlternatives(alternatives, weights);

  return (
    <div className="ar-stack">
      <div className="d-flex justify-content-end">{addButton}</div>
      {suggestionError}

      <section className="ar-card" aria-label={t("compare.weightsLabel")}>
        <div className="ar-card-header">
          <h2 className="h6 mb-0">{t("compare.weightsTitle")}</h2>
          <button type="button" className="btn btn-sm btn-link" onClick={() => setWeights(DEFAULT_WEIGHTS)}>{t("compare.reset")}</button>
        </div>
        <div className="ar-card-body">
          <div className="row g-3">
            {CRITERIA.map((c) => (
              <div className="col-6 col-lg-4" key={c}>
                <label htmlFor={`w-${c}`} className="form-label fs-xs mb-1">{t("compare.weightLabel", { label: t(LABELS[c].label), value: weights[c] })}</label>
                <input id={`w-${c}`} type="range" min={0} max={5} className="form-range" value={weights[c]} onChange={(e) => setWeights((w) => ({ ...w, [c]: Number(e.target.value) }))} />
              </div>
            ))}
          </div>
          {allZero ? (
            <div className="alert alert-warning mb-0 mt-2" role="alert">{t("compare.allZero")}</div>
          ) : (
            <p className="fs-xs text-muted-ar mb-0">{t("compare.scoresHint")}</p>
          )}
        </div>
      </section>

      {ranking.length > 0 && (
        <section className="ar-card" aria-label={t("compare.rankingLabel")}>
          <div className="ar-card-header"><h2 className="h6 mb-0">{t("compare.rankingTitle")}</h2></div>
          <ol className="list-group list-group-flush list-group-numbered">
            {ranking.map((r) => (
              <li key={r.alternative.id} className="list-group-item d-flex gap-2 align-items-baseline">
                <span>{r.alternative.name}{r.alternative.isCurrent && <span className="status-badge status-proposed ms-2">{t("compare.currentProposal")}</span>}</span>
                <strong className="ms-auto">{t("compare.scoreOutOf", { score: r.score })}</strong>
              </li>
            ))}
          </ol>
        </section>
      )}

      {a && b && (
        <>
          <div className="row g-3">
            {[{ label: t("compare.alternativeA"), value: aId, set: setAId, id: "alt-a" }, { label: t("compare.alternativeB"), value: bId, set: setBId, id: "alt-b" }].map((s) => (
              <div className="col-12 col-md-6" key={s.id}>
                <label htmlFor={s.id} className="form-label fw-semibold">{s.label}</label>
                <select id={s.id} className="form-select" value={s.value} onChange={(e) => s.set(e.target.value)}>
                  {alternatives.map((alt) => <option key={alt.id} value={alt.id}>{alt.name}</option>)}
                </select>
              </div>
            ))}
          </div>

          {aId === bId && <div className="alert alert-warning mb-0" role="status">{t("compare.sameTwice")}</div>}

          <section className="ar-card" aria-label={t("compare.ratingsLabel")}>
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr><th scope="col">{t("compare.criterion")}</th><th scope="col">{a.name}</th><th scope="col">{b.name}</th></tr>
                </thead>
                <tbody>
                  {(result?.rows ?? CRITERIA.map((c) => ({ criterion: c, a: a.ratings[c], b: b.ratings[c], winner: "tie" as const }))).map((row) => (
                    <tr key={row.criterion}>
                      <th scope="row" className="fw-normal">{t(LABELS[row.criterion].label)}<div className="fs-xs text-muted-ar">{t(LABELS[row.criterion].hint)}</div></th>
                      <td><Dots value={row.a} t={t} />{row.winner === "a" && <span className="ms-2 fs-xs text-success">{t("compare.better")}</span>}</td>
                      <td><Dots value={row.b} t={t} />{row.winner === "b" && <span className="ms-2 fs-xs text-success">{t("compare.better")}</span>}</td>
                    </tr>
                  ))}
                  {result && (
                    <tr className="table-light">
                      <th scope="row">{t("compare.weightedScore")}</th>
                      <td><strong>{result.scoreA}</strong></td>
                      <td><strong>{result.scoreB}</strong></td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <div className="row g-3">
            {[a, b].map((alt, i) => (
              <div className="col-12 col-xl-6" key={`${alt.id}-${i}`}>
                <section className="ar-card h-100" aria-label={alt.name}>
                  <div className="ar-card-header">
                    <h2 className="h6 mb-0">{alt.name}</h2>
                    <span className="d-flex gap-2 align-items-center">
                      {alt.isCurrent && <span className="status-badge status-proposed">{t("compare.currentProposal")}</span>}
                      <button type="button" className="btn btn-sm btn-link p-0" aria-label={t("compare.edit", { name: alt.name })} onClick={() => setForm({ initial: alt })}><i className="bi bi-pencil" aria-hidden="true" /></button>
                      <button type="button" className="btn btn-sm btn-link text-danger p-0" aria-label={t("compare.delete", { name: alt.name })} onClick={() => run((p) => removeAlternative(p, alt.id))}><i className="bi bi-trash" aria-hidden="true" /></button>
                    </span>
                  </div>
                  <div className="ar-card-body">
                    <p>{alt.summary}</p>
                    <h3 className="h6 text-success"><i className="bi bi-plus-circle me-1" aria-hidden="true" />{t("compare.advantages")}</h3>
                    <ul className="ps-3">{alt.pros.map((p) => <li key={p}>{p}</li>)}</ul>
                    <h3 className="h6 text-danger"><i className="bi bi-dash-circle me-1" aria-hidden="true" />{t("compare.disadvantages")}</h3>
                    <ul className="ps-3">{alt.cons.map((p) => <li key={p}>{p}</li>)}</ul>
                    {alt.costEstimate && (
                      <div className="ar-card ar-card-body bg-light mb-3">
                        <div className="fw-semibold">{alt.costEstimate} <span className="badge text-bg-warning ms-1">{t("compare.estimate")}</span></div>
                        <div className="fs-xs text-muted-ar">{alt.costAssumptions || t("compare.noAssumptions")}</div>
                      </div>
                    )}
                    <h3 className="h6">{t("compare.suitabilityShort")}</h3>
                    <p className="mb-0">{alt.fitVerdict || t("compare.notAssessed")}</p>
                  </div>
                </section>
              </div>
            ))}
          </div>
        </>
      )}
      {suggestionsModal}
      {form && <AlternativeForm initial={form.initial} onClose={() => setForm(null)} />}
    </div>
  );
}
