import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/catalogue/breadcrumbs";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { operator } from "@/content/legal.en";
import { t } from "@/content/strings";

const copy = t.pages.about;

export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.intro,
  alternates: { canonical: "/about" },
};

/** Our story, what and how we print, who for, and where to find us. */
export default function AboutPage() {
  return (
    <Container className="py-10">
      <Breadcrumbs items={[{ href: "/", label: t.catalogue.home }, { label: copy.title }]} />
      <header className="mt-4 max-w-3xl">
        <h1 className="text-[clamp(2.5rem,5vw,3.75rem)] leading-[0.95] tracking-[-0.065em]">{copy.title}</h1>
        <p className="text-fg-muted mt-4 text-xl leading-snug">{copy.intro}</p>
      </header>

      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex max-w-2xl flex-col gap-12">
          <section aria-labelledby="story">
            <h2 id="story" className="text-2xl">
              {copy.storyTitle}
            </h2>
            {copy.story.map((p) => (
              <p key={p} className="mt-3 leading-relaxed">
                {p}
              </p>
            ))}
          </section>

          <section aria-labelledby="make">
            <h2 id="make" className="text-2xl">
              {copy.makeTitle}
            </h2>
            <ul className="mt-4 flex flex-col gap-2">
              {copy.make.map((item) => (
                <li key={item} className="flex gap-3">
                  <span aria-hidden="true" className="bg-primary mt-2.5 h-0.5 w-4 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Where to find us: our studio is also the pickup point. */}
        <aside
          aria-labelledby="visit"
          className="rounded-card bg-primary text-primary-fg on-dark self-start p-6"
        >
          <h2 id="visit" className="text-primary-fg text-2xl">
            {copy.visitTitle}
          </h2>
          <address className="mt-3 text-lg leading-snug not-italic">
            {operator.legalName}
            <br />
            {operator.street}
            <br />
            {operator.postcode} {operator.city}
          </address>
          <p className="mt-3 text-sm opacity-90">{copy.visit}</p>
          <Link
            href="/contact"
            className="text-primary-fg mt-4 inline-block font-semibold underline underline-offset-4"
          >
            {copy.contactLink}
          </Link>
        </aside>
      </div>

      <section aria-labelledby="how" className="border-border mt-16 border-t pt-10">
        <h2 id="how" className="text-2xl">
          {copy.howTitle}
        </h2>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          {copy.how.map((m) => {
            const short = m.title.split(",")[0]; // "DTG", shown large
            return (
              <div key={m.title}>
                <p
                  aria-hidden="true"
                  className="font-display text-primary text-[clamp(4rem,10vw,7rem)] leading-none tracking-[-0.06em]"
                >
                  {short}
                </p>
                <h3 className="mt-2 font-sans text-base font-semibold">{m.title}</h3>
                <p className="text-fg-muted mt-1 max-w-md">{m.body}</p>
              </div>
            );
          })}
        </div>
        <p className="mt-6 max-w-2xl">{copy.howNote}</p>
      </section>

      <section aria-labelledby="for" className="border-border mt-16 border-t pt-10">
        <h2 id="for" className="text-2xl">
          {copy.forTitle}
        </h2>
        <ul className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {t.homeSections.audiences.map((a) => (
            <li key={a.title} className="border-primary border-l-2 pl-4">
              <h3 className="font-sans text-base font-semibold">{a.title}</h3>
              <p className="text-fg-muted mt-1 text-sm">{a.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-16 flex flex-wrap gap-3">
        <ButtonLink href="/shop">{t.home.ctaShop}</ButtonLink>
        <ButtonLink href="/studio" variant="secondary">
          {t.home.ctaStudio}
        </ButtonLink>
      </div>
    </Container>
  );
}
