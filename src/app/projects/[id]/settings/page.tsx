import type { Metadata } from "next";
import { PageIntro } from "@/components/ui/PageIntro";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="ar-main" style={{ maxWidth: 820 }}>
      <PageIntro title="page.settings" description="page.settingsDescription" />
      <SettingsForm />
    </div>
  );
}
