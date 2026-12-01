import Link from "next/link";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export function TopBar() {
  return (
    <header className="ar-topbar d-flex align-items-center px-3 gap-2 gap-sm-3">
      <Link href="/" className="ar-brand min-w-0" aria-label="Architecter home">
        <span className="ar-logo" aria-hidden="true">
          <i className="bi bi-diagram-3-fill" />
        </span>
        <span className="text-truncate">
          Architecter <small className="d-none d-sm-inline ms-1">From requirements to architecture</small>
        </span>
      </Link>
      <div className="ms-auto d-flex align-items-center gap-2">
        <span className="badge text-bg-light border fw-normal d-none d-xl-inline-block" title="Projects are saved in this browser only">
          <i className="bi bi-flask me-1" aria-hidden="true" />
          Preview build
        </span>
        <ThemeToggle />
        <Link href="/projects/new" className="btn btn-primary btn-sm text-nowrap">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          <span className="d-none d-sm-inline">New project</span>
          <span className="visually-hidden d-sm-none">New project</span>
        </Link>
      </div>
    </header>
  );
}
