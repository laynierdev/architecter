"use client";

import { useState } from "react";
import { findConflicts, resolveImport, type ConflictStrategy, type ImportParseResult } from "@/domain/importer";
import { FormError } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { StorageError } from "@/repositories/projectRepository";
import { useT, type Translate } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages";
import { getDocumentStore, getProjectRepository } from "@/state/store";

const STRATEGIES: { value: ConflictStrategy; label: MessageKey }[] = [
  { value: "keep-both", label: "import.keepBoth" },
  { value: "replace", label: "import.replace" },
  { value: "skip", label: "import.skip" },
];

/** Joins the human-readable details of an import outcome, in the reader's language. */
function summarize(t: Translate, saved: number, copied: number, replaced: number, skipped: number): string {
  const details = [copied ? t("import.detailCopied", { count: copied }) : "", replaced ? t("import.detailReplaced", { count: replaced }) : ""].filter(Boolean);
  const summary = saved === 1 ? t("import.summaryOne") : t("import.summary", { count: saved });
  return `${summary}${details.length ? ` (${details.join(", ")})` : ""}${skipped ? t("import.skipped", { count: skipped }) : ""}.`;
}

interface Props {
  fileName: string;
  result: ImportParseResult;
  onClose: () => void;
  onImported: (message: string) => void;
}

/**
 * Shows what a file contains and every problem found BEFORE anything is saved. Imported projects
 * are always added as separate projects; they are never merged into an existing one.
 */
export function ImportModal({ fileName, result, onClose, onImported }: Props) {
  const t = useT();
  const repository = getProjectRepository();
  const existing = repository.list();
  const candidates = findConflicts(existing, result.projects);
  const [choices, setChoices] = useState<Record<string, ConflictStrategy>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const errors = result.issues.filter((i) => i.severity === "error");
  const warnings = result.issues.filter((i) => i.severity === "warning");
  const choiceFor = (id: string): ConflictStrategy => choices[id] ?? "keep-both";

  const runImport = async () => {
    setBusy(true);
    setError(null);
    const outcome = resolveImport(existing, result.projects, (p) => choiceFor(p.id));
    const replacedIds = outcome.save.filter((p) => existing.some((e) => e.id === p.id)).map((p) => p.id);
    let saved = 0;
    try {
      for (const project of outcome.save) {
        repository.save(project);
        saved++;
      }
      // A replaced project no longer has the original files its old version had.
      await Promise.all(replacedIds.map((id) => getDocumentStore().deleteProject(id).catch(() => undefined)));
    } catch (e) {
      setBusy(false);
      setError(t("import.partial", { message: e instanceof StorageError ? e.message : t("import.failed"), saved, total: outcome.save.length }));
      return;
    }
    onImported(summarize(t, saved, outcome.copied, outcome.replaced, outcome.skipped));
    onClose();
  };

  const toImport = candidates.filter((c) => !c.conflict || choiceFor(c.project.id) !== "skip").length;

  return (
    <Modal title={t("import.title")} onClose={onClose} size="lg">
      <p className="text-muted-ar fs-xs">
        {t("import.file")} <strong>{fileName}</strong>. {t("import.nothingSaved")}
      </p>
      <FormError message={error} />

      {errors.length > 0 && (
        <div className="alert alert-danger" role="alert">
          <strong>{result.projects.length === 0 ? t("import.fileCannot") : t("import.someCannot")}</strong>
          <ul className="mb-0 mt-1 ps-3">
            {errors.map((i, n) => (
              <li key={n}>
                <strong>{i.scope}:</strong> {i.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {warnings.length > 0 && (
        <div className="alert alert-warning" role="status">
          <ul className="mb-0 ps-3">
            {warnings.map((i, n) => (
              <li key={n}>
                <strong>{i.scope}:</strong> {i.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {candidates.length > 0 && (
        <ul className="list-group mb-3">
          {candidates.map(({ project, conflict }, index) => (
            <li key={`${project.id}-${index}`} className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span>
                <span className="fw-semibold d-block">{project.name}</span>
                <span className="fs-xs text-muted-ar">
                  {t("import.counts", { components: project.components.length, adrs: project.adrs.length, risks: project.risks.length })}
                </span>
              </span>
              {conflict ? (
                <span className="d-flex align-items-center gap-2">
                  <span className="badge text-bg-warning">{t("import.alreadyExists")}</span>
                  <label htmlFor={`strategy-${index}`} className="visually-hidden">
                    {t("import.whatToDo", { name: project.name })}
                  </label>
                  <select id={`strategy-${index}`} className="form-select form-select-sm" style={{ width: "auto" }} value={choiceFor(project.id)} onChange={(e) => setChoices((c) => ({ ...c, [project.id]: e.target.value as ConflictStrategy }))}>
                    {STRATEGIES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {t(s.label)}
                      </option>
                    ))}
                  </select>
                </span>
              ) : (
                <span className="badge text-bg-success">{t("import.new")}</span>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="d-flex gap-2 justify-content-end">
        <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
          {t("common.cancel")}
        </button>
        {candidates.length > 0 && (
          <button type="button" className="btn btn-primary" disabled={busy || toImport === 0} onClick={runImport}>
            {toImport === 1 ? t("import.importOne") : t("import.import", { count: toImport })}
          </button>
        )}
      </div>
    </Modal>
  );
}
