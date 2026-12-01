import type { Metadata } from "next";
import { PageIntro } from "@/components/ui/PageIntro";
import { RequirementsBoard } from "./RequirementsBoard";

export const metadata: Metadata = { title: "Requirements" };

export default function RequirementsPage() {
  return (
    <div className="ar-main">
      <PageIntro title="page.requirements" description="page.requirementsDescription" />
      <RequirementsBoard />
    </div>
  );
}
