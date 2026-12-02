import type { MessageKey } from "@/i18n/messages";
import type { ComponentKind, Provenance } from "@/domain/types";

/**
 * Presentation for the two enumerations the interface shows most.
 *
 * Icons and colours live here; the words live in the dictionaries, so a component asks for
 * `t(KIND_LABELS[kind])` rather than hardcoding a language.
 */

export const KIND_META: Record<ComponentKind, { icon: string; color: string }> = {
  client: { icon: "bi-phone", color: "var(--kind-client)" },
  gateway: { icon: "bi-signpost-split", color: "var(--kind-gateway)" },
  service: { icon: "bi-box", color: "var(--kind-service)" },
  database: { icon: "bi-database", color: "var(--kind-database)" },
  cache: { icon: "bi-lightning-charge", color: "var(--kind-cache)" },
  queue: { icon: "bi-arrow-left-right", color: "var(--kind-queue)" },
  external: { icon: "bi-cloud", color: "var(--kind-external)" },
};

export const KIND_LABELS: Record<ComponentKind, MessageKey> = {
  client: "kind.client",
  gateway: "kind.gateway",
  service: "kind.service",
  database: "kind.database",
  cache: "kind.cache",
  queue: "kind.queue",
  external: "kind.external",
};

export const PROVENANCE_META: Record<Provenance, { icon: string }> = {
  user: { icon: "bi-person-check" },
  assumption: { icon: "bi-question-diamond" },
  recommendation: { icon: "bi-stars" },
  question: { icon: "bi-chat-left-dots" },
};

export const PROVENANCE_LABELS: Record<Provenance, MessageKey> = {
  user: "provenance.user",
  assumption: "provenance.assumption",
  recommendation: "provenance.recommendation",
  question: "provenance.question",
};

export const PROVENANCE_HINTS: Record<Provenance, MessageKey> = {
  user: "provenance.userHint",
  assumption: "provenance.assumptionHint",
  recommendation: "provenance.recommendationHint",
  question: "provenance.questionHint",
};
