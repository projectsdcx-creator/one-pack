import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/catalogue/breadcrumbs";
import { Container } from "@/components/ui/container";
import { t } from "@/content/strings";
import { getThemes } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: t.catalogue.themesTitle,
  description: t.catalogue.themesIntro,
  alternates: { canonical: "/themes" },
};

export default function ThemesPage() {
  return (
    <Container className="py-10">
      <Breadcrumbs items={[{ href: "/", label: t.catalogue.home }, { label: t.catalogue.themesTitle }]} />
      <h1 className="mt-4 text-[clamp(2.5rem,5vw,3.75rem)] leading-[0.95] tracking-[-0.065em]">
        {t.catalogue.themesTitle}
      </h1>
      <p className="text-fg-muted mt-2">{t.catalogue.themesIntro}</p>
      <Suspense fallback={<p className="text-fg-muted mt-8">{t.catalogue.loading}</p>}>
        <ThemeList />
      </Suspense>
    </Container>
  );
}

export async function ThemeList() {
  await connection(); // catalogue data is read at request time, never during the build
  const themes = await getThemes();
  if (themes.length === 0) return <p className="text-fg-muted mt-8">{t.catalogue.empty}</p>;
  return (
    <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {themes.map((th) => (
        <li key={th.slug}>
          {/* Hover (like the client demo's buttons): turns yellow, lifts, the arrow moves out. */}
          <Link
            href={`/themes/${th.slug}`}
            className="group rounded-card bg-primary text-primary-fg hover:bg-yellow hover:text-primary focus-visible:bg-yellow focus-visible:text-primary flex h-full flex-col justify-between gap-6 p-6 transition-[color,background-color,transform,box-shadow] duration-300 hover:shadow-[0_18px_40px_-20px_rgb(19_62_45/0.6)] motion-safe:hover:-translate-y-1"
          >
            <span className="flex items-start justify-between gap-3">
              <span className="font-display text-2xl">{th.name}</span>
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full border border-current/40 text-sm transition-transform duration-300 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:rotate-12"
              >
                ↗
              </span>
            </span>
            <span className="text-sm opacity-90">{t.catalogue.themeDesigns(th.designCount)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
