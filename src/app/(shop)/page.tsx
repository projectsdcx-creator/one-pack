import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Headline } from "@/components/brand/headline";
import { ProductGrid, ProductGridSkeleton } from "@/components/catalogue/product-grid";
import { JsonLd } from "@/components/seo/json-ld";
import { Band } from "@/components/ui/band";
import { ButtonLink } from "@/components/ui/button";
import { t } from "@/content/strings";
import { getDesignCards, getThemes } from "@/lib/catalogue";
import { storeJsonLd, websiteJsonLd } from "@/lib/seo";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <>
      <JsonLd data={[storeJsonLd(), websiteJsonLd()]} />
      <Band tone="cream">
        <div className="max-w-3xl">
          <p className="kicker text-primary">{t.home.heroKicker}</p>
          <Headline text={t.home.heroTitle} className="mt-4 text-6xl sm:text-8xl" />
          <p className="text-fg-muted mt-6 max-w-xl text-lg">{t.home.heroBody}</p>
          <div className="mt-8 flex flex-wrap items-center gap-6">
            <ButtonLink href="/studio" size="lg">
              {t.home.ctaStudio}
            </ButtonLink>
            <ButtonLink href="/shop" size="lg" variant="secondary">
              {t.home.ctaShop}
            </ButtonLink>
          </div>
        </div>
      </Band>

      <Band tone="off" aria-labelledby="newest-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="kicker text-fg-muted">{t.homeSections.newestKicker}</p>
            <h2 id="newest-heading" className="mt-3 text-4xl sm:text-5xl">
              {t.homeSections.newest}
            </h2>
          </div>
          <ButtonLink href="/shop" variant="secondary">
            {t.homeSections.viewAll}
          </ButtonLink>
        </div>
        <div className="mt-10">
          <Suspense fallback={<ProductGridSkeleton count={4} />}>
            <NewestDesigns />
          </Suspense>
        </div>
      </Band>

      <Suspense fallback={null}>
        <ThemeStrip />
      </Suspense>

      <Band tone="peach" aria-labelledby="studio-heading">
        <p className="kicker text-fg">{t.homeSections.studioKicker}</p>
        <h2 id="studio-heading" className="mt-3 text-4xl sm:text-5xl">
          {t.homeSections.studioTitle}
        </h2>
        <p className="text-fg mt-4 max-w-xl text-lg">{t.homeSections.studioBody}</p>
        <ButtonLink href="/studio" size="lg" className="mt-8">
          {t.home.ctaStudio}
        </ButtonLink>
      </Band>

      <Band tone="red" last aria-labelledby="closing-heading">
        <p className="kicker">{t.homeSections.closingKicker}</p>
        <Headline
          as="h2"
          id="closing-heading"
          text={t.homeSections.closingTitle}
          stopClassName=""
          className="mt-4 text-5xl sm:text-7xl"
        />
      </Band>
    </>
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
    <Band tone="sand" aria-labelledby="themes-heading">
      <p className="kicker text-fg-muted">{t.homeSections.themesKicker}</p>
      <h2 id="themes-heading" className="mt-3 text-4xl sm:text-5xl">
        {t.homeSections.themes}
      </h2>
      <ul className="mt-8 flex flex-wrap gap-2">
        {themes.map((th) => (
          <li key={th.slug}>
            <Link
              href={`/themes/${th.slug}`}
              className="border-primary text-primary hover:bg-primary hover:text-primary-fg rounded-control inline-flex h-11 items-center border-2 px-4 text-sm font-bold transition-colors"
            >
              {th.name}
            </Link>
          </li>
        ))}
      </ul>
    </Band>
  );
}
