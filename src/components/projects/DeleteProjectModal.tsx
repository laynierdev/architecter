"use client";

import { useState } from "react";
import { exportProjectJson } from "@/domain/exchange";
import type { Project } from "@/domain/types";
import { FormError } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { downloadText, slug } from "@/components/ui/download";
import { useT } from "@/i18n/I18nProvider";
import { getDocumentStore, getProjectRepository } from "@/state/store";

export function DeleteProjectModal({ project, onClose, onDeleted }: { project: Project; onClose: () => void; onDeleted: (message: string) => void }) {
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      getProjectRepository().delete(project.id);
      await getDocumentStore().deleteProject(project.id).catch(() => undefined);
      onDeleted(t("deleteProject.done", { name: project.name }));
      onClose();
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : t("deleteProject.failed"));
    }
  };

  return (
    <Modal title={t("deleteProject.title", { name: project.name })} onClose={onClose}>
      <FormError message={error} />
      <p>{t("deleteProject.body", { components: project.components.length, adrs: project.adrs.length, risks: project.risks.length })}</p>
      <p className="fs-xs text-muted-ar">{t("deleteProject.backupHint")}</p>
      <div className="d-flex flex-wrap gap-2 justify-content-between">
        <button type="button" className="btn btn-outline-secondary" onClick={() => downloadText(`${slug(project.name)}.architecter.json`, exportProjectJson(project), "application/json")}>
          <i className="bi bi-download me-1" aria-hidden="true" />{t("shell.downloadBackup")}
        </button>
        <span className="d-flex gap-2">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>
            {t("deleteProject.confirm")}
          </button>
        </span>
      </div>
    </Modal>
  );
}
