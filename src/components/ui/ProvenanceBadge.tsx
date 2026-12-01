"use client";

import type { Provenance } from "@/domain/types";
import { useT } from "@/i18n/I18nProvider";
import { PROVENANCE_HINTS, PROVENANCE_LABELS, PROVENANCE_META } from "@/services/kindMeta";

export function ProvenanceBadge({ value }: { value: Provenance }) {
  const t = useT();
  return (
    <span className={`prov-badge prov-${value}`} title={t(PROVENANCE_HINTS[value])}>
      <i className={`bi ${PROVENANCE_META[value].icon}`} aria-hidden="true" />
      {t(PROVENANCE_LABELS[value])}
    </span>
  );
}
