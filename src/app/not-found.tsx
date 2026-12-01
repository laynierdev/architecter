"use client";

import Link from "next/link";
import { useT } from "@/i18n/I18nProvider";

export default function NotFound() {
  const t = useT();
  return (
    <main id="main-content" tabIndex={-1} className="ar-main text-center py-5">
      <h1 className="h3">{t("page.notFound")}</h1>
      <p className="text-muted-ar">{t("page.notFoundDescription")}</p>
      <Link href="/" className="btn btn-primary">
        {t("shell.backToDashboard")}
      </Link>
    </main>
  );
}
