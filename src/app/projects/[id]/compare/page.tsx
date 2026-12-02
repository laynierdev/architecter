import type { Metadata } from "next";
import { PageIntro } from "@/components/ui/PageIntro";
import { CompareView } from "./CompareView";

export const metadata: Metadata = { title: "Compare" };

export default function ComparePage() {
  return (
    <div className="ar-main">
      <PageIntro title="page.compare" description="page.compareDescription" />
      <CompareView />
    </div>
  );
}
