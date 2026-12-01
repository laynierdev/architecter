import type { Metadata } from "next";
import { SharedProjectView } from "@/components/panels/SharedProjectView";

export const metadata: Metadata = {
  title: "Shared project",
  // The project lives in the URL fragment, which no crawler can read anyway; be explicit about it.
  robots: { index: false, follow: false },
};

export default function SharedProjectPage() {
  return <SharedProjectView />;
}
