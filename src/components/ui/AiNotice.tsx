"use client";

import { useT } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages";
import { useProject } from "@/state/ProjectContext";

/**
 * Tells the user which AI produced what they are looking at. AI output is never presented as
 * authoritative, and mock or fallback answers are always labelled as such.
 */
export function AiNotice({ what }: { what: MessageKey }) {
  const t = useT();
  const { aiMode } = useProject();
  if (!aiMode.known) return null;

  if (aiMode.provider === "gemini") {
    return (
      <div className="alert alert-info py-2 fs-xs d-flex gap-2" role="note">
        <i className="bi bi-stars" aria-hidden="true" />
        <div>{t("ai.generatedBy", { model: aiMode.model ? ` (${aiMode.model})` : "", what: t(what) })}</div>
      </div>
    );
  }

  return (
    <div className="alert alert-warning py-2 fs-xs d-flex gap-2" role="note">
      <i className="bi bi-robot" aria-hidden="true" />
      <div>
        {aiMode.fallback ? (
          <>
            <strong>{t("ai.mockFallbackTitle")}</strong> {aiMode.reason ?? t("ai.mockUnavailable")} {t("ai.mockFallbackBody", { what: t(what) })}
          </>
        ) : (
          <>
            <strong>{t("ai.mockTitle")}</strong> {t("ai.mockBody", { what: t(what) })}
          </>
        )}{" "}
        {t("ai.reviewBeforeRelying")}
      </div>
    </div>
  );
}
