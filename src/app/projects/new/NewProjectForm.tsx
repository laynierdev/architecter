"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createProject } from "@/domain/project";
import type { Project } from "@/domain/types";
import { StorageError } from "@/repositories/projectRepository";
import { Field, FormError } from "@/components/ui/Fields";
import { PageHeader } from "@/components/ui/PageHeader";
import { useT } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages";
import { getProjectRepository } from "@/state/store";

const TARGETS: { id: string; label: MessageKey; placeholder: MessageKey }[] = [
  { id: "users", label: "newProject.targetUsers", placeholder: "newProject.targetUsersPlaceholder" },
  { id: "availability", label: "newProject.targetAvailability", placeholder: "newProject.targetAvailabilityPlaceholder" },
  { id: "latency", label: "newProject.targetLatency", placeholder: "newProject.targetLatencyPlaceholder" },
  { id: "budget", label: "newProject.targetBudget", placeholder: "newProject.targetBudgetPlaceholder" },
];

export function NewProjectForm() {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    let project: Project | undefined;
    try {
      project = createProject({
        name,
        description,
        targets: TARGETS.map((target) => ({ label: t(target.label), value: targets[target.id] ?? "" })),
      });
      getProjectRepository().save(project);
      router.push(`/projects/${project.id}/requirements`);
    } catch (err) {
      // A project that could not be written must not linger in the list half-created.
      if (project && err instanceof StorageError) {
        try {
          getProjectRepository().delete(project.id);
        } catch {
          /* The write failed already; nothing more to clean up. */
        }
      }
      setError(err instanceof Error ? err.message : t("newProject.failed"));
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader title={t("newProject.title")} description={t("newProject.description")} />
      <FormError message={error} />

      <div className="ar-card ar-card-body mb-3">
        <Field label={t("newProject.name")} value={name} onChange={setName} required />
        <Field
          label={t("newProject.what")}
          textarea
          rows={5}
          value={description}
          onChange={setDescription}
          placeholder={t("newProject.whatPlaceholder")}
          help={t("newProject.whatHelp")}
        />
      </div>

      <div className="ar-card ar-card-body mb-4">
        <h2 className="h6">{t("newProject.targetsTitle")}</h2>
        <p className="fs-xs text-muted-ar">{t("newProject.targetsHint")}</p>
        <div className="row g-3">
          {TARGETS.map((target) => (
            <div className="col-12 col-md-6" key={target.id}>
              <Field
                label={t(target.label)}
                value={targets[target.id] ?? ""}
                onChange={(v) => setTargets((s) => ({ ...s, [target.id]: v }))}
                placeholder={t(target.placeholder)}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="d-flex gap-2">
        <button type="submit" className="btn btn-primary">{t("newProject.create")}</button>
        <button type="button" className="btn btn-outline-secondary" onClick={() => router.push("/")}>{t("common.cancel")}</button>
      </div>
    </form>
  );
}
