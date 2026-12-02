import type { Metadata } from "next";
import { PageIntro } from "@/components/ui/PageIntro";
import { AdrWorkspace } from "./AdrWorkspace";

export const metadata: Metadata = { title: "Decisions" };

export default function AdrsPage() {
  return (
    <div className="ar-main">
      <PageIntro title="page.decisions" description="page.decisionsDescription" />
      <AdrWorkspace />
    </div>
  );
}
