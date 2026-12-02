import type { Metadata } from "next";
import { Lexend } from "next/font/google";
import Script from "next/script";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "@/styles/globals.scss";
import { TopBar } from "@/components/layout/TopBar";
import { SkipLink } from "@/components/layout/SkipLink";
import { I18nProvider } from "@/i18n/I18nProvider";

const lexend = Lexend({ subsets: ["latin"], variable: "--font-lexend", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Architecter", template: "%s · Architecter" },
  description: "From requirements to architecture. An AI-assisted system design studio.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // public/theme.js sets data-theme, data-bs-theme and lang before React hydrates, which is a
    // deliberate difference from the server-rendered markup.
    <html lang="en" className={lexend.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        {/* Blocking, same-origin and tiny: it must run before the first paint to avoid a flash of
            the wrong theme. The Content Security Policy allows no inline script. */}
        <Script src="/theme.js" strategy="beforeInteractive" />
        <I18nProvider>
          <SkipLink />
          <TopBar />
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
