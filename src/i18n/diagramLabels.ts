import type { ComponentKind } from "@/domain/types";
import type { DiagramLabels } from "@/services/diagramSvg";
import { KIND_LABELS } from "@/services/kindMeta";
import type { Translate } from "./I18nProvider";

/** The words an exported or printed diagram contains, in the interface language. */
export function diagramLabels(t: Translate): DiagramLabels {
  return {
    kinds: Object.fromEntries(Object.entries(KIND_LABELS).map(([kind, key]) => [kind, t(key)])) as Record<ComponentKind, string>,
    synchronous: t("diagram.synchronous"),
    asynchronous: t("diagram.asynchronous"),
  };
}
