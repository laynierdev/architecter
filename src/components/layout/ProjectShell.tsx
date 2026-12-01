"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { exportProjectJson } from "@/domain/exchange";
import { downloadText, slug } from "@/components/ui/download";
import { useT } from "@/i18n/I18nProvider";
import { useHydrated, useProjectById } from "@/state/hooks";
import { ProjectProvider, useProject } from "@/state/ProjectContext";
import { ProjectNav } from "./ProjectNav";

export function ProjectShell({ id, children }: { id: string; children: ReactNode }) {
  const t = useT();
  const hydrated = useHydrated();
  const project = useProjectById(id);

  if (!hydrated) {
    return (
      <main id="main-content" tabIndex={-1} className="ar-main" aria-busy="true">
        <p className="text-muted-ar">{t("shell.loadingProject")}</p>
      </main>
    );
  }

  if (!project) {
    return (
      <main id="main-content" tabIndex={-1} className="ar-main text-center py-5">
        <h1 className="h3">{t("shell.notFoundTitle")}</h1>
        <p className="text-muted-ar">{t("shell.notFoundBody")}</p>
        <Link href="/" className="btn btn-primary">
          {t("shell.backToDashboard")}
        </Link>
      </main>
    );
  }

  return (
    <ProjectProvider key={id} initial={project}>
      <div className="ar-shell">
        <ProjectNavConnected />
        <main id="main-content" tabIndex={-1} className="min-w-0">
          <StorageBanners />
          {children}
        </main>
      </div>
    </ProjectProvider>
  );
}

function ProjectNavConnected() {
  const { project } = useProject();
  return <ProjectNav projectId={project.id} projectName={project.name} tagline={project.tagline} />;
}

/** Tells the user when their work is not being saved, and how to protect it. */
function StorageBanners() {
  const t = useT();
  const { project, saveError, retrySave, persistent } = useProject();
  if (!saveError && persistent) return null;

  return (
    <div className="px-3 pt-3">
      {!persistent && (
        <div className="alert alert-warning py-2 fs-xs mb-2" role="alert">
          <i className="bi bi-exclamation-triangle me-1" aria-hidden="true" />
          {t("shell.storageBlocked")}
        </div>
      )}
      {saveError && (
        <div className="alert alert-danger py-2 fs-xs mb-2 d-flex flex-wrap align-items-center gap-2" role="alert">
          <span>
            <i className="bi bi-x-octagon me-1" aria-hidden="true" />
            <strong>{t("shell.notSaved")}</strong> {saveError} {t("shell.changesOnlyHere")}
          </span>
          <span className="ms-auto d-flex gap-2">
            <button type="button" className="btn btn-sm btn-outline-danger" onClick={retrySave}>
              {t("shell.tryAgain")}
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={() => downloadText(`${slug(project.name)}.architecter.json`, exportProjectJson(project), "application/json")}>
              <i className="bi bi-download me-1" aria-hidden="true" />{t("shell.downloadBackup")}
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
