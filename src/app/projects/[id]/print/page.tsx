import type { Metadata } from "next";
import { PrintableDocument } from "@/components/panels/PrintableDocument";

export const metadata: Metadata = { title: "Printable document" };

export default function PrintPage() {
  return <PrintableDocument />;
}
