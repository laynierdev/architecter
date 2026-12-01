"use client";

import Link from "next/link";
import { useState } from "react";
import { adrsToMarkdown, exportProjectJson, toMarkdown, toMermaid } from "@/domain/exchange";
import type { ComponentKind } from "@/domain/types";
import { ShareModal } from "@/components/projects/ShareModal";
import { RecordFlowModal } from "./RecordFlowModal";
import { Modal } from "@/components/ui/Modal";
import { downloadBlob, downloadText, slug } from "@/components/ui/download";
import { useAction } from "@/components/ui/useAction";
import { svgToPngBlob } from "@/services/diagramRaster";
import { toDiagramSvg } from "@/services/diagramSvg";
import { useT } from "@/i18n/I18nProvider";
import { KIND_LABELS } from "@/services/kindMeta";
import { useProject } from "@/state/ProjectContext";

/**
 * Every way of getting a project out of Architecter, in one place. It is rendered inline in
 * Settings and inside a dialog from the architecture toolbar, so both stay in step.
 *
 * Exports are always built from the project's own data, never from a separate AI summary.
 */

interface ExportAction {
  id: string;
  label: string;
  hint: string;
  icon: string;
  disabled?: boolean;
  run: () => void | Promise<void>;
}

/** Credit carried by exported images, as the project licence asks of anything derived from it. */
const CREDIT = "Made with Architecter · github.com/laynierdev/architecter";

export function ExportActions() {
  const t = useT();
  const { project } = useProject();
  const { busy, error, run } = useAction();
  const [sharing, setSharing] = useState(false);
  const [recording, setRecording] = useState(false);
  const base = slug(project.name);
  const noComponents = project.components.length === 0;

  // The key in an exported diagram is written in the language the interface is in.
  const kindLabels = Object.fromEntries(Object.entries(KIND_LABELS).map(([kind, key]) => [kind, t(key)])) as Record<ComponentKind, string>;
  const diagramSvg = () =>
    toDiagramSvg(
      project.components,
      project.relationships,
      { title: project.name, subtitle: project.tagline || project.architectureStyle, footer: CREDIT },
      kindLabels,
    );

  const actions: ExportAction[] = [
    {
      id: "png",
      label: t("export.pngLabel"),
      hint: t("export.pngHint"),
      icon: "bi-file-earmark-image",
      disabled: noComponents,
      run: () => run(async () => downloadBlob(`${base}.png`, await svgToPngBlob(diagramSvg()))),
    },
    {
      id: "svg",
      label: t("export.svgLabel"),
      hint: t("export.svgHint"),
      icon: "bi-filetype-svg",
      disabled: noComponents,
      run: () => downloadText(`${base}.svg`, diagramSvg(), "image/svg+xml"),
    },
    {
      id: "json",
      label: t("export.jsonLabel"),
      hint: t("export.jsonHint"),
      icon: "bi-file-earmark-code",
      run: () => downloadText(`${base}.architecter.json`, exportProjectJson(project), "application/json"),
    },
    {
      id: "markdown",
      label: t("export.markdownLabel"),
      hint: t("export.markdownHint"),
      icon: "bi-markdown",
      run: () => downloadText(`${base}.md`, toMarkdown(project), "text/markdown"),
    },
    {
      id: "adrs",
      label: t("export.adrsLabel"),
      hint: t("export.adrsHint"),
      icon: "bi-journal-text",
      disabled: project.adrs.length === 0,
      run: () => downloadText(`${base}-adrs.md`, adrsToMarkdown(project), "text/markdown"),
    },
    {
      id: "mermaid",
      label: t("export.mermaidLabel"),
      hint: t("export.mermaidHint"),
      icon: "bi-diagram-3",
      disabled: noComponents,
      run: () => downloadText(`${base}.mmd`, toMermaid(project), "text/plain"),
    },
  ];

  return (
    <div>
      <div className="row g-2">
        <div className="col-12 col-md-6">
          <button type="button" className="btn btn-outline-secondary w-100 h-100 text-start d-flex gap-2 align-items-start" onClick={() => setSharing(true)}>
            <i className="bi bi-share mt-1" aria-hidden="true" />
            <span className="min-w-0">
              <span className="d-block fw-semibold">{t("export.shareLabel")}</span>
              <span className="d-block fs-xs text-muted-ar">{t("export.shareHint")}</span>
            </span>
          </button>
        </div>
        <div className="col-12 col-md-6">
          <button
            type="button"
            className="btn btn-outline-secondary w-100 h-100 text-start d-flex gap-2 align-items-start"
            disabled={project.flows.length === 0}
            onClick={() => setRecording(true)}
          >
            <i className="bi bi-record-circle mt-1" aria-hidden="true" />
            <span className="min-w-0">
              <span className="d-block fw-semibold">{t("export.recordLabel")}</span>
              <span className="d-block fs-xs text-muted-ar">{t("export.recordHint")}</span>
            </span>
          </button>
        </div>
        <div className="col-12 col-md-6">
          <Link href={`/projects/${project.id}/print`} className="btn btn-outline-secondary w-100 h-100 text-start d-flex gap-2 align-items-start">
            <i className="bi bi-printer mt-1" aria-hidden="true" />
            <span className="min-w-0">
              <span className="d-block fw-semibold">{t("export.printLabel")}</span>
              <span className="d-block fs-xs text-muted-ar">{t("export.printHint")}</span>
            </span>
          </Link>
        </div>
        {actions.map((action) => (
          <div key={action.id} className="col-12 col-md-6">
            <button
              type="button"
              className="btn btn-outline-secondary w-100 h-100 text-start d-flex gap-2 align-items-start"
              disabled={action.disabled || busy}
              onClick={() => void action.run()}
            >
              <i className={`bi ${action.icon} mt-1`} aria-hidden="true" />
              <span className="min-w-0">
                <span className="d-block fw-semibold">{action.label}</span>
                <span className="d-block fs-xs text-muted-ar">{action.hint}</span>
              </span>
            </button>
          </div>
        ))}
      </div>
      {busy && (
        <p className="fs-xs text-muted-ar mt-2 mb-0" role="status">
          {t("export.preparing")}
        </p>
      )}
      {error && (
        <div className="alert alert-danger py-2 fs-xs mt-2 mb-0" role="alert">
          {error}
        </div>
      )}
      {sharing && <ShareModal project={project} onClose={() => setSharing(false)} />}
      {recording && <RecordFlowModal project={project} onClose={() => setRecording(false)} />}
    </div>
  );
}

/** The same actions in a dialog, for the architecture workspace toolbar. */
export function ExportModal({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <Modal title={t("export.dialogTitle")} onClose={onClose} size="lg">
      <ExportActions />
    </Modal>
  );
}
