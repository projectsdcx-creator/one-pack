import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/ui/container";
import { t } from "@/content/strings";

const help = [
  { href: "/faq", label: t.footer.faq },
  { href: "/shipping-returns", label: t.footer.shippingReturns },
  { href: "/contact", label: t.footer.contact },
];

// The Impressum must be linked from every page footer (UWG Art. 3(1)(s)).
const legal = [
  { href: "/impressum", label: t.footer.impressum },
  { href: "/privacy", label: t.footer.privacy },
  { href: "/terms", label: t.footer.terms },
];

export function SiteFooter() {
  return (
    <footer className="bg-footer text-primary-fg">
      <Container className="grid gap-10 py-16 sm:grid-cols-[2fr_1fr_1fr] sm:py-20">
        <div>
          <Logo tagline className="text-primary-fg" />
          <p className="font-display mt-8 max-w-xs text-4xl leading-none font-bold tracking-[-0.06em]">
            {t.footer.tagline}
          </p>
          <address className="mt-6 text-sm not-italic opacity-85">{t.footer.address}</address>
        </div>
        <FooterNav heading={t.footer.helpHeading} links={help} />
        <FooterNav heading={t.footer.legalHeading} links={legal} />
      </Container>
      <div className="border-primary-fg/15 border-t">
        <Container className="flex flex-wrap justify-between gap-2 py-5 text-[0.625rem] font-bold tracking-[0.16em] uppercase opacity-85">
          <p>{t.brand.name} · {t.brand.taglineAlt}</p>
          <p>{t.topStrip.right}</p>
        </Container>
      </div>
    </footer>
  );
}

function FooterNav({ heading, links }: { heading: string; links: { href: string; label: string }[] }) {
  return (
    <nav aria-label={heading}>
      <h2 className="kicker text-accent-yellow">{heading}</h2>
      <ul className="mt-4 flex flex-col gap-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="decoration-accent-yellow underline decoration-transparent decoration-2 underline-offset-4 hover:decoration-inherit"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
