"use client";

import { useCallback, useState } from "react";
import { useT } from "@/i18n/I18nProvider";

/** Tracks an async action (such as an AI call): busy flag and a readable error. */
export function useAction() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.somethingWentWrong"));
      return undefined;
    } finally {
      setBusy(false);
    }
  }, [t]);

  return { busy, error, run, clearError: () => setError(null) };
}
