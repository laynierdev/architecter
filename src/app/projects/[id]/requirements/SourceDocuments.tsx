"use client";

import { useState } from "react";
import { formatBytes, removeDocument } from "@/domain/documents";
import type { SourceDocument } from "@/domain/types";
import { FormError } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { downloadBlob } from "@/components/ui/download";
import { useLocale, useT } from "@/i18n/I18nProvider";
import { useProject } from "@/state/ProjectContext";
import { getDocumentStore } from "@/state/store";

interface Props {
  onAdd: () => void;
  onAnalyze: (doc: SourceDocument) => void;
  busy: boolean;
}

export function SourceDocuments({ onAdd, onAnalyze, busy }: Props) {
  const t = useT();
  const locale = useLocale();
  const { project, run } = useProject();
  const [viewing, setViewing] = useState<SourceDocument | null>(null);
  const [error, setError] = useState<string | null>(null);

  const download = async (doc: SourceDocument) => {
    setError(null);
    try {
      const stored = await getDocumentStore().get(project.id, doc.id);
      if (!stored) return setError(t("docs.missingOriginal", { name: doc.name }));
      downloadBlob(doc.name, new Blob([stored.bytes], { type: stored.type }));
    } catch {
      setError(t("docs.readFailed"));
    }
  };

  const remove = async (doc: SourceDocument) => {
    setError(null);
    const result = run((p) => removeDocument(p, doc.id));
    if (!result.ok) return setError(result.error);
    await getDocumentStore().delete(project.id, doc.id).catch(() => undefined);
  };

  return (
    <section className="ar-card" aria-label={t("docs.sectionLabel")}>
      <div className="ar-card-header">
        <h2 className="h6 mb-0">{t("docs.title")}</h2>
        <button type="button" className="btn btn-sm btn-outline-primary" onClick={onAdd}>
          <i className="bi bi-file-earmark-arrow-up me-1" aria-hidden="true" />{t("docs.add")}
        </button>
      </div>
      <FormError message={error} />
      {project.documents.length === 0 ? (
        <p className="ar-card-body text-muted-ar mb-0">{t("docs.none")}</p>
      ) : (
        <ul className="list-group list-group-flush">
          {project.documents.map((doc) => (
            <li key={doc.id} className="list-group-item d-flex flex-wrap align-items-center justify-content-between gap-2">
              <span>
                <i className="bi bi-file-earmark-text me-1" aria-hidden="true" />
                <span className="fw-semibold">{doc.name}</span>
                <span className="d-block fs-xs text-muted-ar">
                  {t("docs.meta", {
                    kind: doc.kind.toUpperCase(),
                    size: formatBytes(doc.size),
                    chars: doc.extractedText.length.toLocaleString(locale),
                    truncated: doc.truncated ? t("docs.truncatedSuffix") : "",
                    date: new Date(doc.addedAt).toLocaleDateString(locale),
                  })}
                  {!doc.originalStored && t("docs.notStored")}
                </span>
              </span>
              <span className="d-flex flex-wrap gap-1">
                <button type="button" className="btn btn-sm btn-outline-primary" disabled={busy} onClick={() => onAnalyze(doc)}>
                  <i className="bi bi-stars me-1" aria-hidden="true" />{t("docs.analyze")}
                </button>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setViewing(doc)}>
                  {t("docs.viewText")}
                </button>
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={!doc.originalStored} title={doc.originalStored ? t("docs.downloadOriginal") : t("docs.originalUnavailable")} onClick={() => void download(doc)}>
                  <i className="bi bi-download" aria-hidden="true" />
                  <span className="visually-hidden">{t("docs.downloadLabel", { name: doc.name })}</span>
                </button>
                <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => void remove(doc)}>
                  <i className="bi bi-trash" aria-hidden="true" />
                  <span className="visually-hidden">{t("docs.removeLabel", { name: doc.name })}</span>
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {viewing && (
        <Modal title={viewing.name} onClose={() => setViewing(null)} size="lg">
          <pre className="fs-xs" style={{ whiteSpace: "pre-wrap", maxHeight: "60vh", overflow: "auto" }} tabIndex={0}>
            {viewing.extractedText}
          </pre>
        </Modal>
      )}
    </section>
  );
}
