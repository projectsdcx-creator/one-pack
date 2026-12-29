import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Fragment, Suspense, type ReactNode } from "react";
import { AudienceIcon } from "@/components/brand/audience-icon";
import { GarmentIcon } from "@/components/brand/garment-icon";
import { CatalogueImg } from "@/components/catalogue/catalogue-img";
import { PhotoMarquee } from "@/components/catalogue/photo-marquee";
import { HeroRotator } from "@/components/home/hero-rotator";
import { PrintingScene } from "@/components/home/printing-scene";
import { ProductGrid } from "@/components/catalogue/product-grid";
import { revealDelay } from "@/components/motion/reveal";
import { JsonLd } from "@/components/seo/json-ld";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Price } from "@/components/ui/price";
import { t } from "@/content/strings";
import { getDesignCards, getGarments, getThemes, type ProductCardData } from "@/lib/catalogue";
import { mixedCards } from "@/lib/catalogue/showcase";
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
      <Printing />
      <Suspense fallback={null}>
        <Canvases />
      </Suspense>
      <Steps />

      <section aria-labelledby="moving-heading" className="bg-surface-muted overflow-hidden py-20 sm:py-28">
        <Container>
          <SectionHead
            kicker={s.collectionKicker}
            id="moving-heading"
            title={
              <>
                {s.marqueeTitle.before} <em>{s.marqueeTitle.accent}</em>.
              </>
            }
            body={s.marqueeBody}
            link={{ href: "/shop", label: s.exploreShop }}
          />
          <div className="mt-10">
            <Suspense fallback={<div className="h-80" />}>
              <MovingDesigns />
            </Suspense>
          </div>
        </Container>
      </section>

      <Suspense fallback={null}>
        <ThemeStrip />
      </Suspense>
      <Suspense fallback={<Manifesto />}>
        <ManifestoWithPhotos />
      </Suspense>
      <Audiences />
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
    <div data-reveal className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:gap-12">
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
            <ButtonLink href={link.href} variant="secondary" className="mt-4">
              {link.label}
            </ButtonLink>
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
            {h.heroLine.before} <br />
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
        <Suspense fallback={<HeroArt />}>
          <HeroPhotos />
        </Suspense>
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
      <HeroBadges />
    </div>
  );
}

function HeroBadges() {
  return (
    <>
      <span
        aria-hidden="true"
        className="bg-yellow font-display text-fg absolute -top-6 -left-4 z-10 flex size-24 -rotate-12 items-center justify-center rounded-full p-3 text-center text-[0.625rem] leading-tight font-bold tracking-[0.12em] uppercase sm:size-28"
      >
        {h.heroBadge}
      </span>
      <span
        aria-hidden="true"
        className="bg-red text-primary-fg font-display absolute top-[38%] -right-3 z-10 rotate-6 px-4 py-3 text-xs font-bold tracking-[0.14em] uppercase sm:-right-4"
      >
        {h.heroTag} ↗
      </span>
    </>
  );
}

/**
 * Real products from the collection pinned on the peach board like prints. They change every few
 * seconds (featured designs first, garments taking turns): see HeroRotator.
 */
async function HeroPhotos() {
  await connection(); // catalogue data is read at request time, never during the build
  const picks = mixedCards(await getDesignCards("newest"), 16, { prefer: "T-Shirt" });
  if (picks.length < 2) return <HeroArt />;
  return <HeroRotator cards={picks} />;
}

function Slogans() {
  // Three rounds per copy so one copy is wider than the screen; two copies loop seamlessly.
  const round = Array.from({ length: 3 }, (_, r) =>
    s.slogans.map((line) => (
      <Fragment key={`${r}-${line}`}>
        <span>{line}</span>
        <span className="text-base">✳</span>
      </Fragment>
    )),
  );
  const text = "font-display text-fg text-xs font-bold tracking-[0.14em] uppercase";
  return (
    <div aria-hidden="true" className="bg-yellow overflow-hidden py-3.5">
      {/* Moving band; with reduced motion the still version below shows instead. */}
      <div className={cn(text, "motion-safe:animate-slogans hidden w-max motion-safe:flex")}>
        <p className="flex shrink-0 items-center gap-6 pr-6">{round}</p>
        <p className="flex shrink-0 items-center gap-6 pr-6">{round}</p>
      </div>
      <p
        className={cn(
          text,
          "flex flex-wrap items-center justify-center gap-x-6 gap-y-1 px-4 motion-safe:hidden",
        )}
      >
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

/** Under the hero: a garment printer printing a shirt (drawn in code, see PrintingScene). */
function Printing() {
  return (
    <section aria-labelledby="printing-heading" className="bg-primary on-dark overflow-hidden py-16 sm:py-24">
      <Container className="grid items-center gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-16">
        <div data-reveal>
          <p className="kicker text-yellow flex items-center gap-2.5">
            <span aria-hidden="true" className="bg-red size-2 shrink-0 rounded-full" />
            {s.printKicker}
          </p>
          <h2
            id="printing-heading"
            className="text-primary-fg mt-4 text-[clamp(2.25rem,5vw,3.5rem)] leading-[0.95] font-bold tracking-[-0.065em]"
          >
            {s.printTitle.before} <em>{s.printTitle.accent}</em>.
          </h2>
          <p className="text-primary-fg/85 mt-6 max-w-md text-lg leading-relaxed">{s.printBody}</p>
          <ButtonLink href="/about#how" variant="light" className="mt-8">
            {s.printLink}
          </ButtonLink>
        </div>
        <PrintingScene label={s.printArt} className="block h-auto w-full" />
      </Container>
    </section>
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
            <li key={g.slug} data-reveal style={revealDelay(i, 3)} className="group relative flex flex-col">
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
        <ol className="bg-border border-border mt-12 grid gap-px border sm:grid-cols-3">
          {s.steps.map((step, i) => (
            <li
              key={step.title}
              data-reveal
              style={revealDelay(i, 3)}
              className="bg-surface flex flex-col gap-4 p-7 sm:p-9"
            >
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

async function MovingDesigns() {
  await connection(); // catalogue data is read at request time, never during the build
  const cards = await getDesignCards("newest");
  const moving = mixedCards(cards, 32); // two rows of 16
  // A strip needs photos; a catalogue without them (development, tests) gets the plain grid.
  if (moving.length < 6) return <ProductGrid cards={cards.slice(0, 8)} />;
  return <PhotoMarquee cards={moving} />;
}

async function ThemeStrip() {
  await connection();
  const themes = await getThemes();
  if (themes.length === 0) return null;
  return (
    <section aria-labelledby="themes-heading" className="py-20 sm:py-24">
      <Container>
        <SectionHead kicker={s.themesKicker} id="themes-heading" title={s.themes} body={s.themesBody} />
        <ul data-reveal className="mt-10 flex flex-wrap gap-3">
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

async function ManifestoWithPhotos() {
  await connection();
  // Different products from the hero's: skip the first few of the mix.
  const photos = mixedCards(await getDesignCards("newest"), 10).slice(6, 10);
  return <Manifesto photos={photos} />;
}

function Manifesto({ photos = [] }: { photos?: ProductCardData[] }) {
  const lines = (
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
  );
  return (
    <section aria-labelledby="studio-heading" className="on-dark bg-primary text-primary-fg py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div data-reveal>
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
        {photos.length === 4 ? (
          <div className="relative">
            <ul className="grid grid-cols-2 gap-2 sm:gap-3">
              {photos.map((c, i) => (
                <li
                  key={c.href}
                  data-reveal
                  style={revealDelay(i, 2)}
                  className="bg-primary-hover aspect-square overflow-hidden"
                >
                  <CatalogueImg image={c.image!} sizes="(min-width: 1024px) 26vw, 50vw" />
                </li>
              ))}
            </ul>
            <p
              aria-hidden="true"
              className="kicker bg-primary text-yellow absolute right-3 bottom-3 border border-current px-4 py-3 leading-relaxed sm:right-5 sm:bottom-5"
            >
              {s.manifestoLines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </p>
          </div>
        ) : (
          lines
        )}
      </Container>
    </section>
  );
}

const audienceTints = ["bg-surface", "bg-peach", "bg-primary-soft", "bg-yellow"];

function Audiences() {
  return (
    <section aria-labelledby="audience-heading" className="bg-surface-muted py-20 sm:py-28">
      <Container>
        <SectionHead
          kicker={s.audienceKicker}
          id="audience-heading"
          title={
            <>
              {s.audienceTitle.before} <em>{s.audienceTitle.accent}</em>.
            </>
          }
          body={s.audienceBody}
        />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {s.audiences.map((a, i) => (
            <li
              key={a.title}
              data-reveal
              style={revealDelay(i)}
              className={cn("flex min-h-64 flex-col p-6 sm:p-7", audienceTints[i])}
            >
              <p className="kicker text-fg text-[0.625rem]">
                {String(i + 1).padStart(2, "0")} / {a.tag}
              </p>
              <AudienceIcon index={i} className="text-red mt-8 size-9" />
              <h3 className="text-fg mt-8 text-xl leading-tight font-bold tracking-[-0.03em]">{a.title}</h3>
              <p className="text-fg mt-2 text-sm">{a.body}</p>
            </li>
          ))}
        </ul>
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
      <Container data-reveal className="flex flex-col items-center">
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
