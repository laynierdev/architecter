import type { Metadata } from "next";
import { PageIntro } from "@/components/ui/PageIntro";
import { RisksView } from "./RisksView";

export const metadata: Metadata = { title: "Risks & quality" };

export default function RisksPage() {
  return (
    <div className="ar-main">
      <PageIntro title="page.risks" description="page.risksDescription" />
      <RisksView />
    </div>
  );
}
