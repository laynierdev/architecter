"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { ArchComponent } from "@/domain/types";
import { KIND_LABELS, KIND_META } from "@/services/kindMeta";
import { useT } from "@/i18n/I18nProvider";

export type ArchNodeData = {
  component: ArchComponent;
  active: boolean;
  selected: boolean;
  dimmed: boolean;
  [key: string]: unknown;
};
export type ArchNodeType = Node<ArchNodeData, "arch">;

export function ArchNode({ data }: NodeProps<ArchNodeType>) {
  const t = useT();
  const { component, active, selected, dimmed } = data;
  const meta = KIND_META[component.kind];
  const classes = [
    "arch-node",
    `kind-${component.kind}`,
    active ? "is-active" : "",
    selected ? "is-selected" : "",
    dimmed ? "is-dim" : "",
    component.provenance === "assumption" ? "is-assumption" : "",
  ].join(" ");

  return (
    <div className={classes} title={`${component.name} — ${t(KIND_LABELS[component.kind])}`}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <div className="node-icon" aria-hidden="true">
        <i className={`bi ${meta.icon}`} />
      </div>
      <div className="min-w-0">
        <div className="node-name">{component.name}</div>
        <div className="node-tech">{component.technology}</div>
      </div>
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}
