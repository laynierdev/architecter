"use client";

import Link from "next/link";
import { Credits } from "@/components/ui/Credits";
import { PageHeader } from "@/components/ui/PageHeader";
import { useT } from "@/i18n/I18nProvider";
import type { MessageKey } from "@/i18n/messages";
import { ProjectList } from "./ProjectList";

const STEPS: { icon: string; title: MessageKey; text: MessageKey }[] = [
  { icon: "bi-list-check", title: "dashboard.how1Title", text: "dashboard.how1Text" },
  { icon: "bi-diagram-3", title: "dashboard.how2Title", text: "dashboard.how2Text" },
  { icon: "bi-columns-gap", title: "dashboard.how3Title", text: "dashboard.how3Text" },
  { icon: "bi-journal-text", title: "dashboard.how4Title", text: "dashboard.how4Text" },
];

export default function DashboardPage() {
  const t = useT();
  return (
    <main id="main-content" tabIndex={-1} className="ar-main container-xl">
      <PageHeader
        title={t("dashboard.title")}
        description={t("dashboard.description")}
        actions={
          <Link href="/projects/new" className="btn btn-primary">
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            {t("topbar.newProject")}
          </Link>
        }
      />

      <ProjectList />

      <section className="mt-5" aria-labelledby="how-heading">
        <h2 id="how-heading" className="h5 mb-3">
          {t("dashboard.howTitle")}
        </h2>
        <ol className="row g-3 list-unstyled">
          {STEPS.map((step) => (
            <li key={step.title} className="col-12 col-md-6 col-xl-3">
              <div className="ar-card ar-card-body h-100">
                <i className={`bi ${step.icon} fs-4 text-primary`} aria-hidden="true" />
                <h3 className="h6 mt-2">{t(step.title)}</h3>
                <p className="fs-xs text-muted-ar mb-0">{t(step.text)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mt-5 pt-3 border-top">
        <Credits className="mb-0" />
      </footer>
    </main>
  );
}
