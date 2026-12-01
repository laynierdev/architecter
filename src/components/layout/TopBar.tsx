"use client";

import Link from "next/link";
import { LanguageToggle } from "@/components/ui/LanguageToggle";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useT } from "@/i18n/I18nProvider";

export function TopBar() {
  const t = useT();
  return (
    <header className="ar-topbar d-flex align-items-center px-3 gap-2 gap-sm-3">
      <Link href="/" className="ar-brand min-w-0" aria-label={t("topbar.home")}>
        <span className="ar-logo" aria-hidden="true">
          <i className="bi bi-diagram-3-fill" />
        </span>
        <span className="text-truncate">
          Architecter <small className="d-none d-sm-inline ms-1">{t("topbar.tagline")}</small>
        </span>
      </Link>
      <div className="ms-auto d-flex align-items-center gap-2">
        <span className="badge text-bg-light border fw-normal d-none d-xxl-inline-block" title={t("topbar.previewBuildHint")}>
          <i className="bi bi-flask me-1" aria-hidden="true" />
          {t("topbar.previewBuild")}
        </span>
        <LanguageToggle />
        <ThemeToggle />
        <Link href="/projects/new" className="btn btn-primary btn-sm text-nowrap">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          <span className="d-none d-lg-inline">{t("topbar.newProject")}</span>
          <span className="visually-hidden d-lg-none">{t("topbar.newProject")}</span>
        </Link>
      </div>
    </header>
  );
}
