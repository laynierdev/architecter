"use client";

import { useState } from "react";
import { updateProjectInfo } from "@/domain/project";
import { ExportActions } from "@/components/panels/ExportActions";
import { Credits } from "@/components/ui/Credits";
import { Field, FormError } from "@/components/ui/Fields";
import { useT } from "@/i18n/I18nProvider";
import { useProject } from "@/state/ProjectContext";

export function SettingsForm() {
  const t = useT();
  const { project, run, aiMode } = useProject();
  const [name, setName] = useState(project.name);
  const [tagline, setTagline] = useState(project.tagline);
  const [description, setDescription] = useState(project.description);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  return (
    <div className="ar-stack ar-stack-sm">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const result = run((p) => updateProjectInfo(p, { name, tagline, description }));
          setError(result.ok ? null : result.error);
          setSaved(result.ok);
        }}
      >
        <div className="ar-card ar-card-body mb-3">
          <FormError message={error} />
          <Field label={t("settings.projectName")} value={name} onChange={(v) => { setName(v); setSaved(false); }} required />
          <Field label={t("settings.tagline")} value={tagline} onChange={(v) => { setTagline(v); setSaved(false); }} />
          <Field label={t("settings.description")} textarea rows={4} value={description} onChange={(v) => { setDescription(v); setSaved(false); }} />
          <div className="d-flex align-items-center gap-3">
            <button type="submit" className="btn btn-primary">{t("settings.saveChanges")}</button>
            {saved && <span role="status" className="text-success fs-xs"><i className="bi bi-check-circle me-1" aria-hidden="true" />{t("settings.saved")}</span>}
          </div>
        </div>
      </form>

      <section className="ar-card ar-card-body" aria-labelledby="export-h">
        <h2 id="export-h" className="h6">{t("settings.exportTitle")}</h2>
        <p className="fs-xs text-muted-ar">{t("settings.exportHint")}</p>
        <ExportActions />
      </section>

      <section className="ar-card ar-card-body" aria-labelledby="ai-h">
        <h2 id="ai-h" className="h6">{t("settings.aiTitle")}</h2>
        <p className="mb-2">
          {t("settings.aiActive")} <span className={`badge ${aiMode.provider === "mock" ? "text-bg-warning" : "text-bg-success"}`}>{aiMode.known ? aiMode.provider : t("settings.aiChecking")}</span>
          {aiMode.provider === "gemini" && aiMode.model && <span className="fs-xs text-muted-ar ms-2">{aiMode.model}</span>}
        </p>
        <p className="fs-xs text-muted-ar mb-0">
          {t("settings.aiHint")}
          {aiMode.fallback ? t("settings.aiFallback", { reason: aiMode.reason ?? t("settings.aiFallbackUnknown") }) : ""}
          {aiMode.provider === "mock" && !aiMode.fallback ? t("settings.aiMockOnly") : ""}
        </p>
      </section>

      <section className="ar-card ar-card-body" aria-labelledby="about-h">
        <h2 id="about-h" className="h6">{t("settings.aboutTitle")}</h2>
        <Credits className="mb-0" />
      </section>
    </div>
  );
}
