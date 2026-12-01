"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages";

const ITEMS: { slug: string; label: MessageKey; icon: string }[] = [
  { slug: "", label: "nav.overview", icon: "bi-grid-1x2" },
  { slug: "requirements", label: "nav.requirements", icon: "bi-list-check" },
  { slug: "architecture", label: "nav.architecture", icon: "bi-diagram-3" },
  { slug: "compare", label: "nav.compare", icon: "bi-columns-gap" },
  { slug: "adrs", label: "nav.decisions", icon: "bi-journal-text" },
  { slug: "risks", label: "nav.risks", icon: "bi-shield-exclamation" },
  { slug: "settings", label: "nav.settings", icon: "bi-gear" },
];

export function ProjectNav({ projectId, projectName, tagline }: { projectId: string; projectName: string; tagline: string }) {
  const t = useT();
  const pathname = usePathname();
  const base = `/projects/${projectId}`;

  return (
    <nav className="ar-sidebar" aria-label={t("nav.label")}>
      <div className="ar-project-card px-2 pb-3 mb-2 border-bottom">
        <div className="fs-xs text-muted-ar">{t("nav.project")}</div>
        <div className="fw-semibold">{projectName}</div>
        <div className="fs-xs text-muted-ar">{tagline}</div>
      </div>
      <div className="ar-nav-list">
        {ITEMS.map((item) => {
          const href = item.slug ? `${base}/${item.slug}` : base;
          const active = item.slug ? pathname.startsWith(href) : pathname === base;
          return (
            <Link key={item.slug} href={href} className={`ar-nav-link ${active ? "active" : ""}`} aria-current={active ? "page" : undefined}>
              <i className={`bi ${item.icon}`} aria-hidden="true" />
              {t(item.label)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
