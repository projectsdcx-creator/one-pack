import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Fragment, Suspense, type ReactNode } from "react";
import { GarmentIcon } from "@/components/brand/garment-icon";
import { ProductGrid, ProductGridSkeleton } from "@/components/catalogue/product-grid";
import { JsonLd } from "@/components/seo/json-ld";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Price } from "@/components/ui/price";
import { t } from "@/content/strings";
import { getDesignCards, getGarments, getThemes } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import { storeJsonLd, websiteJsonLd } from "@/lib/seo";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const h = t.home;
const s = t.homeSections;

export default function Home() {
  return (
    <>
      <JsonLd data={[storeJsonLd(), websiteJsonLd()]} />
      <Hero />
      <Slogans />
      <Suspense fallback={null}>
        <Canvases />
      </Suspense>
      <Steps />

      <section aria-labelledby="newest-heading" className="py-20 sm:py-28">
        <Container>
          <SectionHead
            kicker={s.collectionKicker}
            id="newest-heading"
            title={s.newest}
            body={s.newestBody}
            link={{ href: "/shop", label: s.viewAll }}
          />
          <div className="mt-12">
            <Suspense fallback={<ProductGridSkeleton count={4} />}>
              <NewestDesigns />
            </Suspense>
          </div>
        </Container>
      </section>

      <Suspense fallback={null}>
        <ThemeStrip />
      </Suspense>
      <Manifesto />
      <Closing />
    </>
  );
}

function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("kicker text-primary flex items-center gap-2.5", className)}>
      <span aria-hidden="true" className="bg-red size-2 shrink-0 rounded-full" />
      {children}
    </p>
  );
}

function SectionHead({
  kicker,
  id,
  title,
  body,
  link,
}: {
  kicker: string;
  id: string;
  title: ReactNode;
  body?: string;
  link?: { href: string; label: string };
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:gap-12">
      <div>
        <Kicker>{kicker}</Kicker>
        <h2
          id={id}
          className="mt-4 text-[clamp(2.25rem,5vw,3.5rem)] leading-[0.95] font-bold tracking-[-0.065em]"
        >
          {title}
        </h2>
      </div>
      {(body || link) && (
        <div className="lg:pb-2">
          {body && <p className="text-fg-muted max-w-md">{body}</p>}
          {link && (
            <Link
              href={link.href}
              className="kicker text-fg decoration-orange hover:decoration-primary mt-4 inline-flex gap-2 underline decoration-2 underline-offset-8"
            >
              {link.label}
              <span aria-hidden="true">↗</span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function Hero() {
  return (
    <section className="overflow-hidden">
      <Container className="grid items-center gap-14 py-12 sm:py-16 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:py-20">
        <div className="lg:order-2">
          <Kicker>{h.kicker}</Kicker>
          <h1 className="mt-6 text-[clamp(3.25rem,7.4vw,6.25rem)] leading-[0.88] font-bold tracking-[-0.085em] uppercase">
            {h.heroLine.before}
            <br />
            <em className="text-[0.92em] normal-case">{h.heroLine.accent}</em> {h.heroLine.after}
            <span className="text-red">.</span>
          </h1>
          <p className="text-fg-muted mt-7 max-w-md text-lg leading-relaxed">{h.heroBody}</p>
          <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
            <ButtonLink href="/studio" size="lg" arrow>
              {h.ctaStudio}
            </ButtonLink>
            <ButtonLink href="/shop" size="lg" variant="secondary" arrow>
              {h.ctaShop}
            </ButtonLink>
          </div>
          <p className="kicker text-fg mt-12 flex items-center gap-3">
            <span aria-hidden="true" className="flex gap-1">
              <span className="bg-yellow h-5 w-1.5" />
              <span className="bg-red h-5 w-1.5" />
              <span className="bg-primary h-5 w-1.5" />
            </span>
            {h.heroAudience}
          </p>
        </div>
        <HeroArt />
      </Container>
    </section>
  );
}

function HeroArt() {
  return (
    <div className="relative mx-3 lg:order-1 lg:mx-0">
      <div role="img" aria-label={h.heroArt} className="bg-peach relative aspect-[4/5] overflow-hidden">
        <GarmentIcon code="TSHIRT" className="text-primary absolute inset-x-[10%] top-[11%] w-[80%]" />
        <p
          aria-hidden="true"
          className="font-display text-bg absolute inset-x-0 top-[34%] text-center text-[clamp(1.6rem,4.6vw,2.9rem)] leading-[0.86] font-bold tracking-[-0.07em] uppercase"
        >
          Your
          <br />
          story
        </p>
        <span aria-hidden="true" className="kicker text-fg absolute bottom-5 left-5">
          {h.heroCaption}
        </span>
      </div>
      <span
        aria-hidden="true"
        className="bg-yellow font-display text-fg absolute -top-6 -left-4 flex size-24 -rotate-12 items-center justify-center rounded-full p-3 text-center text-[0.625rem] leading-tight font-bold tracking-[0.12em] uppercase sm:size-28"
      >
        {h.heroBadge}
      </span>
      <span
        aria-hidden="true"
        className="bg-red text-primary-fg font-display absolute top-[64%] -right-3 rotate-6 px-4 py-3 text-xs font-bold tracking-[0.14em] uppercase sm:top-[30%] sm:-right-4"
      >
        {h.heroTag} ↗
      </span>
    </div>
  );
}

function Slogans() {
  return (
    <div aria-hidden="true" className="bg-yellow py-3.5">
      <p className="font-display text-fg flex flex-wrap items-center justify-center gap-x-6 gap-y-1 px-4 text-xs font-bold tracking-[0.14em] uppercase">
        {s.slogans.map((line, i) => (
          <Fragment key={line}>
            {i > 0 && <span className="hidden text-base sm:inline">✳</span>}
            <span>{line}</span>
          </Fragment>
        ))}
      </p>
    </div>
  );
}

const tints = ["bg-surface-muted", "bg-primary-soft", "bg-peach", "bg-surface"];

async function Canvases() {
  await connection(); // catalogue data is read at request time, never during the build
  const garments = await getGarments();
  if (garments.length === 0) return null;
  return (
    <section aria-labelledby="canvas-heading" className="py-20 sm:py-28">
      <Container>
        <SectionHead
          kicker={s.canvasKicker}
          id="canvas-heading"
          title={
            <>
              {s.canvasTitle.before} <em>{s.canvasTitle.accent}</em>.
            </>
          }
          body={s.canvasBody}
          link={{ href: "/studio", label: s.canvasLink }}
        />
        <ul
          className={cn(
            "mt-12 grid grid-cols-2 gap-4 sm:gap-6",
            garments.length % 3 === 1 ? "lg:grid-cols-4" : "lg:grid-cols-3",
          )}
        >
          {garments.map((g, i) => (
            <li key={g.slug} className="group relative flex flex-col">
              <div
                className={cn(
                  "relative flex aspect-[4/3.4] items-center justify-center",
                  tints[i % tints.length],
                )}
              >
                <GarmentIcon
                  code={g.code}
                  className="text-primary h-[66%] w-auto transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:-rotate-3"
                />
                <span aria-hidden="true" className="kicker text-fg absolute bottom-4 left-4 text-[0.625rem]">
                  {String(i + 1).padStart(2, "0")} / ONEPAC
                </span>
                <span
                  aria-hidden="true"
                  className="bg-bg text-fg group-hover:bg-primary group-hover:text-primary-fg absolute top-4 right-4 flex size-9 items-center justify-center transition-colors"
                >
                  ↗
                </span>
              </div>
              <h3 className="mt-4 text-lg font-bold tracking-[-0.03em]">
                <Link href={`/shop/${g.slug}`} className="after:absolute after:inset-0">
                  {g.name}
                </Link>
              </h3>
              <p className="text-fg-muted text-sm">
                <Price rappen={g.fromRappen} from className="text-fg" /> · {s.designsCount(g.listingCount)}
              </p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function Steps() {
  return (
    <section aria-labelledby="steps-heading" className="bg-surface border-border border-y py-20 sm:py-28">
      <Container>
        <SectionHead kicker={s.stepsKicker} id="steps-heading" title={s.stepsTitle} body={s.stepsBody} />
        <ol className="bg-border mt-12 grid gap-px border-border border sm:grid-cols-3">
          {s.steps.map((step, i) => (
            <li key={step.title} className="bg-surface flex flex-col gap-4 p-7 sm:p-9">
              <span
                aria-hidden="true"
                className="font-display text-red text-5xl font-bold tracking-[-0.06em]"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="text-xl font-bold tracking-[-0.03em]">{step.title}</h3>
              <p className="text-fg-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

async function NewestDesigns() {
  await connection(); // catalogue data is read at request time, never during the build
  const cards = (await getDesignCards("newest")).slice(0, 8);
  return <ProductGrid cards={cards} />;
}

async function ThemeStrip() {
  await connection();
  const themes = await getThemes();
  if (themes.length === 0) return null;
  return (
    <section aria-labelledby="themes-heading" className="bg-surface-muted py-20 sm:py-24">
      <Container>
        <SectionHead kicker={s.themesKicker} id="themes-heading" title={s.themes} body={s.themesBody} />
        <ul className="mt-10 flex flex-wrap gap-3">
          {themes.map((th) => (
            <li key={th.slug}>
              <Link
                href={`/themes/${th.slug}`}
                className="border-fg text-fg hover:bg-fg hover:text-bg font-display inline-flex h-12 items-center gap-3 border-2 px-5 font-bold tracking-[-0.02em] transition-colors"
              >
                {th.name}
                <span aria-hidden="true">↗</span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function Manifesto() {
  return (
    <section aria-labelledby="studio-heading" className="on-dark bg-primary text-primary-fg py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <p className="kicker text-yellow">{s.studioKicker}</p>
          <h2
            id="studio-heading"
            className="text-primary-fg mt-4 text-[clamp(2.25rem,5vw,3.75rem)] leading-[0.95] font-bold tracking-[-0.065em]"
          >
            {s.studioTitle}
          </h2>
          <p className="mt-5 max-w-lg opacity-90">{s.studioBody}</p>
          <ButtonLink href="/studio" size="lg" variant="light" arrow className="mt-9">
            {h.ctaMake}
          </ButtonLink>
        </div>
        <p
          aria-hidden="true"
          className="font-display text-yellow text-[clamp(2.5rem,6vw,4.75rem)] leading-[0.9] font-bold tracking-[-0.07em] uppercase"
        >
          {s.manifestoLines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </p>
      </Container>
    </section>
  );
}

function Closing() {
  return (
    <section
      data-band-last
      aria-labelledby="closing-heading"
      className="bg-red text-primary-fg py-20 text-center sm:py-28"
    >
      <Container className="flex flex-col items-center">
        <p className="kicker text-primary-fg">{s.closingKicker}</p>
        <h2
          id="closing-heading"
          className="text-primary-fg mt-4 max-w-3xl text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.95] font-bold tracking-[-0.065em]"
        >
          {s.closingTitle}
        </h2>
        <p className="mt-5 max-w-md">{s.closingBody}</p>
        <ButtonLink href="/studio" size="lg" variant="light" arrow className="mt-9">
          {h.ctaStudio}
        </ButtonLink>
      </Container>
    </section>
  );
}
