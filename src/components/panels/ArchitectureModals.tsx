"use client";

import { useState } from "react";
import { addComponent, addRelationship, analyzeImpact, removeComponent, removeRelationship, updateComponent, updateRelationship } from "@/domain/architecture";
import { applyProposal, approveProposal, selectOperations } from "@/domain/proposals";
import { createSnapshot, deleteSnapshot, restoreSnapshot } from "@/domain/snapshots";
import type { ArchComponent, ChangeOperation, ChangeProposal, ComponentKind, Relationship } from "@/domain/types";
import { KIND_LABELS, KIND_META } from "@/services/kindMeta";
import { cleanLines, Field, FormError, LinesField, SelectField } from "@/components/ui/Fields";
import { AiNotice } from "@/components/ui/AiNotice";
import { Modal } from "@/components/ui/Modal";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { useLocale, useT, type Translate } from "@/i18n/I18nProvider";
import { useProject } from "@/state/ProjectContext";

const KIND_VALUES = Object.keys(KIND_META) as ComponentKind[];

// Component form --------------------------------------------------------

export function ComponentFormModal({ initial, onClose, onSaved }: { initial?: ArchComponent; onClose: () => void; onSaved?: (id: string) => void }) {
  const t = useT();
  const { project, run } = useProject();
  const kindOptions = KIND_VALUES.map((k) => ({ value: k, label: t(KIND_LABELS[k]) }));
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState<ComponentKind>(initial?.kind ?? "service");
  const [layer, setLayer] = useState(initial?.layer ?? "Core services");
  const [technology, setTechnology] = useState(initial?.technology ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [responsibilities, setResponsibilities] = useState(initial?.responsibilities ?? []);
  const [rationale, setRationale] = useState(initial?.rationale ?? "");
  const [failureMode, setFailureMode] = useState(initial?.failureMode ?? "");
  const [scaling, setScaling] = useState(initial?.scaling ?? "");
  const [error, setError] = useState<string | null>(null);
  const layers = [...new Set(project.components.map((c) => c.layer))];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const values = { name, kind, layer: layer.trim() || "Core services", technology, description, responsibilities: cleanLines(responsibilities), rationale, failureMode, scaling };
    const newId = initial?.id;
    const result = run((p) => (initial ? updateComponent(p, initial.id, values) : addComponent(p, { ...values, provenance: "user" })));
    if (!result.ok) return setError(result.error);
    onSaved?.(newId ?? "");
    onClose();
  };

  return (
    <Modal title={initial ? t("modals.editComponent", { name: initial.name }) : t("modals.addComponent")} onClose={onClose} size="lg">
      <form onSubmit={submit}>
        <FormError message={error} />
        <div className="row">
          <div className="col-md-6"><Field label={t("modals.name")} value={name} onChange={setName} required /></div>
          <div className="col-md-6"><SelectField label={t("modals.type")} value={kind} onChange={setKind} options={kindOptions} /></div>
          <div className="col-md-6">
            <Field label={t("modals.layer")} value={layer} onChange={setLayer} help={t("modals.layerHelp")} />
          </div>
          <div className="col-md-6"><Field label={t("modals.technology")} value={technology} onChange={setTechnology} placeholder={t("modals.technologyPlaceholder")} /></div>
        </div>
        <Field label={t("modals.description")} textarea value={description} onChange={setDescription} />
        <LinesField label={t("modals.responsibilities")} value={responsibilities} onChange={setResponsibilities} />
        <Field label={t("modals.whyThisChoice")} textarea value={rationale} onChange={setRationale} />
        <div className="row">
          <div className="col-md-6"><Field label={t("modals.ifItFails")} textarea value={failureMode} onChange={setFailureMode} /></div>
          <div className="col-md-6"><Field label={t("modals.howItScales")} textarea value={scaling} onChange={setScaling} /></div>
        </div>
        {layers.length > 0 && <p className="fs-xs text-muted-ar">{t("modals.existingLayers", { layers: layers.join(", ") })}</p>}
        <div className="d-flex gap-2 justify-content-end">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t("common.cancel")}</button>
          <button type="submit" className="btn btn-primary">{initial ? t("modals.saveChanges") : t("modals.addComponent")}</button>
        </div>
      </form>
    </Modal>
  );
}

// Relationship form -----------------------------------------------------

export function RelationshipFormModal({ initial, sourceId, onClose }: { initial?: Relationship; sourceId?: string; onClose: () => void }) {
  const t = useT();
  const { project, run } = useProject();
  const options = project.components.map((c) => ({ value: c.id, label: c.name }));
  const [source, setSource] = useState(initial?.source ?? sourceId ?? options[0]?.value ?? "");
  const [target, setTarget] = useState(initial?.target ?? options.find((o) => o.value !== (sourceId ?? ""))?.value ?? "");
  const [protocol, setProtocol] = useState(initial?.protocol ?? "HTTPS / REST");
  const [label, setLabel] = useState(initial?.label ?? "");
  const [isAsync, setAsync] = useState(initial?.async ?? false);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (protocol.trim() === "" || label.trim() === "") return setError(t("modals.protocolRequired"));
    const result = run((p) =>
      initial
        ? updateRelationship(p, initial.id, { protocol: protocol.trim(), label: label.trim(), async: isAsync })
        : addRelationship(p, { source, target, protocol: protocol.trim(), label: label.trim(), async: isAsync }),
    );
    if (!result.ok) return setError(result.error);
    onClose();
  };

  return (
    <Modal title={initial ? t("modals.editConnection") : t("modals.addConnection")} onClose={onClose}>
      <form onSubmit={submit}>
        <FormError message={error} />
        {!initial && (
          <div className="row">
            <div className="col-6"><SelectField label={t("modals.from")} value={source} onChange={setSource} options={options} /></div>
            <div className="col-6"><SelectField label={t("modals.to")} value={target} onChange={setTarget} options={options} /></div>
          </div>
        )}
        <Field label={t("modals.purpose")} value={label} onChange={setLabel} placeholder={t("modals.purposePlaceholder")} required />
        <Field label={t("modals.protocol")} value={protocol} onChange={setProtocol} placeholder={t("modals.protocolPlaceholder")} required />
        <div className="form-check mb-3">
          <input id="rel-async" type="checkbox" className="form-check-input" checked={isAsync} onChange={(e) => setAsync(e.target.checked)} />
          <label htmlFor="rel-async" className="form-check-label">{t("modals.async")}</label>
        </div>
        <div className="d-flex gap-2 justify-content-end">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t("common.cancel")}</button>
          <button type="submit" className="btn btn-primary">{initial ? t("modals.saveChanges") : t("modals.addConnection")}</button>
        </div>
      </form>
    </Modal>
  );
}

// Deleting with impact preview -----------------------------------------

export function DeleteComponentModal({ component, onClose, onDeleted }: { component: ArchComponent; onClose: () => void; onDeleted: () => void }) {
  const t = useT();
  const { project, run } = useProject();
  const impact = analyzeImpact(project, component.id);
  const connections = project.relationships.filter((r) => r.source === component.id || r.target === component.id).length;
  const [error, setError] = useState<string | null>(null);

  return (
    <Modal title={t("modals.deleteComponentTitle", { name: component.name })} onClose={onClose}>
      <FormError message={error} />
      <p>{impact.summary}</p>
      <ul className="fs-xs">
        <li>{t("modals.connectionsRemoved", { count: connections })}</li>
        {impact.affectedFlows.length > 0 && <li>{t("modals.flowsLoseSteps", { count: impact.affectedFlows.length })}</li>}
        {impact.relatedRisks.length > 0 && <li>{t("modals.risksUnlinked", { count: impact.relatedRisks.length })}</li>}
      </ul>
      <p className="fs-xs text-muted-ar">{t("modals.canUndo")}</p>
      <div className="d-flex gap-2 justify-content-end">
        <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t("common.cancel")}</button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            const result = run((p) => removeComponent(p, component.id));
            if (!result.ok) return setError(result.error);
            onDeleted();
            onClose();
          }}
        >
          {t("modals.deleteComponent")}
        </button>
      </div>
    </Modal>
  );
}

export function DeleteRelationshipModal({ relationship, onClose, onDeleted }: { relationship: Relationship; onClose: () => void; onDeleted: () => void }) {
  const t = useT();
  const { run } = useProject();
  return (
    <Modal title={t("modals.deleteConnectionTitle")} onClose={onClose}>
      <p>{t("modals.deleteConnectionBody", { label: relationship.label, protocol: relationship.protocol })}</p>
      <div className="d-flex gap-2 justify-content-end">
        <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t("common.cancel")}</button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            run((p) => removeRelationship(p, relationship.id));
            onDeleted();
            onClose();
          }}
        >
          {t("modals.deleteConnection")}
        </button>
      </div>
    </Modal>
  );
}

// AI proposal review ----------------------------------------------------

function describeOperation(t: Translate, op: ChangeOperation, names: Map<string, string>): { icon: string; text: string; provenance?: ArchComponent["provenance"] } {
  const n = (id: string) => names.get(id) ?? id;
  switch (op.op) {
    case "add_component":
      return {
        icon: "bi-plus-square",
        text: t("modals.opAdd", {
          kind: t(KIND_LABELS[op.component.kind]).toLowerCase(),
          name: op.component.name,
          technology: op.component.technology || t("modals.opNoTechnology"),
        }),
        provenance: op.component.provenance,
      };
    case "update_component":
      return { icon: "bi-pencil-square", text: t("modals.opUpdate", { name: n(op.id), fields: Object.keys(op.changes).join(", ") }) };
    case "remove_component":
      return { icon: "bi-trash", text: t("modals.opRemove", { name: n(op.id) }) };
    case "add_relationship":
      return {
        icon: "bi-arrow-right",
        text: t("modals.opConnect", {
          source: n(op.relationship.source),
          target: n(op.relationship.target),
          label: op.relationship.label,
          protocol: op.relationship.protocol,
        }),
      };
    case "remove_relationship":
      return { icon: "bi-scissors", text: t("modals.opRemoveConnection", { id: op.id }) };
  }
}

export function ProposalReviewModal({ proposal, onClose, onApplied }: { proposal: ChangeProposal; onClose: () => void; onApplied: () => void }) {
  const t = useT();
  const { project, run } = useProject();
  const [selected, setSelected] = useState<Set<number>>(() => new Set(proposal.operations.map((_, i) => i)));
  const [error, setError] = useState<string | null>(null);

  const names = new Map(project.components.map((c) => [c.id, c.name]));
  proposal.operations.forEach((op) => op.op === "add_component" && names.set(op.component.id, op.component.name));

  const toggle = (i: number) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const apply = () => {
    const result = run((p) => applyProposal(p, approveProposal(selectOperations(proposal, [...selected]))));
    if (!result.ok) return setError(result.error);
    onApplied();
    onClose();
  };

  return (
    <Modal title={proposal.title} onClose={onClose} size="lg">
      <FormError message={error} />
      <AiNotice what="ai.whatProposal" />
      <p>{proposal.summary}</p>
      {proposal.architectureStyle && (
        <p className="fs-xs">
          <strong>{t("modals.suggestedStyle")}</strong> {proposal.architectureStyle}. {proposal.styleJustification}
        </p>
      )}
      <p className="fw-semibold mb-1">{t("modals.selectChanges")}</p>
      <ul className="list-group mb-3">
        {proposal.operations.map((op, i) => {
          const d = describeOperation(t, op, names);
          return (
            <li key={i} className="list-group-item d-flex gap-2 align-items-start">
              <input id={`op-${i}`} className="form-check-input mt-1" type="checkbox" checked={selected.has(i)} onChange={() => toggle(i)} />
              <label htmlFor={`op-${i}`} className="flex-grow-1">
                <i className={`bi ${d.icon} me-1`} aria-hidden="true" />
                {d.text}
              </label>
              {d.provenance && <ProvenanceBadge value={d.provenance} />}
            </li>
          );
        })}
      </ul>
      <p className="fs-xs text-muted-ar">{t("modals.nothingUntilApply")}</p>
      <div className="d-flex gap-2 justify-content-end">
        <button type="button" className="btn btn-outline-secondary" onClick={onClose}>{t("modals.discardProposal")}</button>
        <button type="button" className="btn btn-primary" disabled={selected.size === 0} onClick={apply}>
          {selected.size === 1 ? t("modals.approveApplyOne") : t("modals.approveApply", { count: selected.size })}
        </button>
      </div>
    </Modal>
  );
}

// Snapshots -------------------------------------------------------------

export function SnapshotsModal({ onClose }: { onClose: () => void }) {
  const t = useT();
  const locale = useLocale();
  const { project, run } = useProject();
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  const act = (operation: Parameters<typeof run>[0]) => {
    const result = run(operation);
    setError(result.ok ? null : result.error);
    return result.ok;
  };

  return (
    <Modal title={t("modals.snapshots")} onClose={onClose}>
      <FormError message={error} />
      <form
        className="d-flex gap-2 mb-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (label.trim() && act((p) => createSnapshot(p, label))) setLabel("");
        }}
      >
        <label htmlFor="snap-label" className="visually-hidden">{t("modals.snapshotName")}</label>
        <input id="snap-label" className="form-control" placeholder={t("modals.snapshotPlaceholder")} value={label} onChange={(e) => setLabel(e.target.value)} />
        <button className="btn btn-primary text-nowrap" type="submit" disabled={!label.trim()}>{t("modals.saveSnapshot")}</button>
      </form>
      {project.snapshots.length === 0 ? (
        <p className="text-muted-ar">{t("modals.noSnapshots")}</p>
      ) : (
        <ul className="list-group">
          {[...project.snapshots].reverse().map((s) => (
            <li key={s.id} className="list-group-item d-flex justify-content-between align-items-center gap-2">
              <span>
                <span className="fw-semibold d-block">{s.label}</span>
                <span className="fs-xs text-muted-ar">{t("modals.snapshotMeta", { date: new Date(s.createdAt).toLocaleString(locale), count: s.components.length })}</span>
              </span>
              <span className="d-flex gap-1">
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => act((p) => restoreSnapshot(p, s.id))}>{t("modals.restore")}</button>
                <button type="button" className="btn btn-sm btn-outline-secondary" aria-label={t("modals.deleteSnapshot", { label: s.label })} onClick={() => act((p) => deleteSnapshot(p, s.id))}>
                  <i className="bi bi-trash" aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="fs-xs text-muted-ar mt-3 mb-0">{t("modals.restoreNote")}</p>
    </Modal>
  );
}
