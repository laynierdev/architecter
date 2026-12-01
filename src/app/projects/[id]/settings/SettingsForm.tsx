"use client";

import { useState } from "react";
import { updateProjectInfo } from "@/domain/project";
import { ExportActions } from "@/components/panels/ExportActions";
import { Credits } from "@/components/ui/Credits";
import { Field, FormError } from "@/components/ui/Fields";
import { useProject } from "@/state/ProjectContext";

export function SettingsForm() {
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
          <Field label="Project name" value={name} onChange={(v) => { setName(v); setSaved(false); }} required />
          <Field label="Tagline" value={tagline} onChange={(v) => { setTagline(v); setSaved(false); }} />
          <Field label="Description" textarea rows={4} value={description} onChange={(v) => { setDescription(v); setSaved(false); }} />
          <div className="d-flex align-items-center gap-3">
            <button type="submit" className="btn btn-primary">Save changes</button>
            {saved && <span role="status" className="text-success fs-xs"><i className="bi bi-check-circle me-1" aria-hidden="true" />Saved</span>}
          </div>
        </div>
      </form>

      <section className="ar-card ar-card-body" aria-labelledby="export-h">
        <h2 id="export-h" className="h6">Export</h2>
        <p className="fs-xs text-muted-ar">Exports are generated from your project data, never from a separate AI summary. To restore a backup, use “Import backup” on the dashboard. Source documents keep their extracted text in the backup, but not the original files.</p>
        <ExportActions />
      </section>

      <section className="ar-card ar-card-body" aria-labelledby="ai-h">
        <h2 id="ai-h" className="h6">AI provider</h2>
        <p className="mb-2">
          Active provider: <span className={`badge ${aiMode.provider === "mock" ? "text-bg-warning" : "text-bg-success"}`}>{aiMode.known ? aiMode.provider : "checking…"}</span>
          {aiMode.provider === "gemini" && aiMode.model && <span className="fs-xs text-muted-ar ms-2">{aiMode.model}</span>}
        </p>
        <p className="fs-xs text-muted-ar mb-0">
          The provider is chosen on the server from environment variables (see <code>.env.example</code>): your API key is never entered into or stored by the browser.
          {aiMode.fallback ? ` The last request used the mock because: ${aiMode.reason ?? "the provider was unavailable"}.` : ""}
          {aiMode.provider === "mock" && !aiMode.fallback ? " Without a key, answers come from deterministic rules instead of a language model." : ""}
        </p>
      </section>

      <section className="ar-card ar-card-body" aria-labelledby="about-h">
        <h2 id="about-h" className="h6">About</h2>
        <Credits className="mb-0" />
      </section>
    </div>
  );
}
