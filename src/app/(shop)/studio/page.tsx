import type { Metadata } from "next";
import { Archivo_Black, Bebas_Neue, Permanent_Marker } from "next/font/google";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Breadcrumbs } from "@/components/catalogue/breadcrumbs";
import { StudioLoader } from "@/components/studio/studio-loader";
import { Container } from "@/components/ui/container";
import { t } from "@/content/strings";
import { formatChf } from "@/lib/money";
import { getStudioConfig } from "@/lib/studio/config";

// Text fonts offered in the studio (CLAUDE.md section 6).
const archivo = Archivo_Black({ weight: "400", subsets: ["latin"], variable: "--font-studio-archivo" });
const bebas = Bebas_Neue({ weight: "400", subsets: ["latin"], variable: "--font-studio-bebas" });
const marker = Permanent_Marker({ weight: "400", subsets: ["latin"], variable: "--font-studio-marker" });

const FONTS = [
  { id: "archivo-black", label: "Archivo Black", family: archivo.style.fontFamily },
  { id: "bebas-neue", label: "Bebas Neue", family: bebas.style.fontFamily },
  { id: "permanent-marker", label: "Permanent Marker", family: marker.style.fontFamily },
];

export const metadata: Metadata = {
  title: t.studio.title,
  description: t.studio.intro,
  alternates: { canonical: "/studio" },
};

export default function StudioPage({ searchParams }: PageProps<"/studio">) {
  return (
    // Wide enough for the shirt and the tools side by side.
    <Container className={`max-w-6xl py-10 ${archivo.variable} ${bebas.variable} ${marker.variable}`}>
      <Breadcrumbs items={[{ href: "/", label: t.catalogue.home }, { label: t.studio.title }]} />
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <h1 className="text-[clamp(2.5rem,5vw,3.75rem)] leading-[0.95] tracking-[-0.065em]">
            {t.studio.title}
          </h1>
          <p className="text-fg-muted mt-3 max-w-xl text-lg">{t.studio.intro}</p>
        </div>
        {/* A real sequence, so it is numbered. */}
        <ol aria-label={t.studio.stepsLabel} className="grid gap-3 sm:grid-cols-3 lg:max-w-[38rem]">
          {t.studio.steps.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span
                aria-hidden="true"
                className="bg-primary text-primary-fg font-display flex size-8 shrink-0 items-center justify-center rounded-full text-sm"
              >
                {i + 1}
              </span>
              <span className="text-sm">
                <span className="text-primary block font-semibold">{step.title}</span>
                <span className="text-fg-muted">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-8">
        <Suspense fallback={<p className="text-fg-muted py-24 text-center">{t.studio.loading}</p>}>
          <Studio searchParams={searchParams} />
        </Suspense>
      </div>
    </Container>
  );
}

async function Studio({ searchParams }: { searchParams: PageProps<"/studio">["searchParams"] }) {
  await connection(); // studio settings come from the database at request time
  const [catalogue, params] = await Promise.all([getStudioConfig(), searchParams]);
  if (!catalogue) return <p className="text-fg-muted py-12">{t.studio.unavailable}</p>;
  const product = typeof params.product === "string" ? params.product : undefined;
  const facts = t.studio.facts;
  return (
    <>
      <StudioLoader catalogue={catalogue} initialSlug={product} fonts={FONTS} />
      <section aria-labelledby="good-to-know" className="border-border mt-16 border-t pt-10">
        <h2 id="good-to-know" className="text-2xl">
          {t.studio.goodToKnow}
        </h2>
        <ul className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <Fact title={facts.quality.title}>{facts.quality.body}</Fact>
          <Fact title={facts.sides.title}>
            {facts.sides.body(formatChf(catalogue.secondSideSurchargeRappen))}
          </Fact>
          <Fact title={facts.printing.title}>{facts.printing.body}</Fact>
          <Fact title={facts.bulk.title}>
            {facts.bulk.body}{" "}
            <Link href="/contact" className="text-primary font-semibold underline underline-offset-4">
              {facts.bulk.link}
            </Link>
          </Fact>
        </ul>
      </section>
    </>
  );
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="border-primary border-l-2 pl-4">
      <h3 className="font-sans text-base font-semibold">{title}</h3>
      <p className="text-fg-muted mt-1 text-sm">{children}</p>
    </li>
  );
}
