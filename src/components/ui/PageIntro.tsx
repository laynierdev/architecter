"use client";

import { useT } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages";
import { PageHeader } from "./PageHeader";

/**
 * A page heading whose words come from the dictionaries. Pages stay server components (they
 * export `metadata`), so the translation happens in this small client child.
 */
export function PageIntro({ title, description }: { title: MessageKey; description: MessageKey }) {
  const t = useT();
  return <PageHeader title={t(title)} description={t(description)} />;
}
