"use client";

import { useT } from "@/i18n/I18nProvider";

/** First thing in the tab order: jumps keyboard users straight to the page's main content. */
export function SkipLink() {
  const t = useT();
  return (
    <a href="#main-content" className="skip-link">
      {t("topbar.skipToContent")}
    </a>
  );
}
