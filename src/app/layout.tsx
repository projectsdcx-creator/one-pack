import type { Metadata } from "next";
import { DM_Sans, DM_Serif_Display, Space_Grotesk } from "next/font/google";
import { t } from "@/content/strings";
import "./globals.css";

// Brand typefaces from OnePac's client demo (see docs/decisions.md).
const body = DM_Sans({ variable: "--font-body", weight: ["400", "500", "600", "700"], subsets: ["latin"] });
const heading = Space_Grotesk({ variable: "--font-heading", weight: "700", subsets: ["latin"] });
// Accent: one emphasised word in big headlines, e.g. WEAR <em>your</em> STORY.
const serif = DM_Serif_Display({
  variable: "--font-serif",
  weight: "400",
  style: "italic",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: `${t.brand.name} · ${t.brand.tagline}`, template: `%s · ${t.brand.name}` },
  description: "Print-on-demand clothing from Zürich. Design your own T-shirt online.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable} ${serif.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
