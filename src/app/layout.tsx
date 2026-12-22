import type { Metadata } from "next";
import { DM_Sans, DM_Serif_Display, Space_Grotesk } from "next/font/google";
import { t } from "@/content/strings";
import "./globals.css";

// Brand typefaces from the client demo (read 13 Dec 2026).
const body = DM_Sans({ variable: "--font-body", subsets: ["latin"] });
const heading = Space_Grotesk({ variable: "--font-heading", subsets: ["latin"] });
const accent = DM_Serif_Display({
  variable: "--font-accent",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: `${t.brand.name} · ${t.brand.tagline}`, template: `%s · ${t.brand.name}` },
  description: "Print-on-demand clothing from Zürich. Design your own T-shirt in 3D.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable} ${accent.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
