import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { t } from "@/content/strings";
import { Suspense } from "react";
import { CartCount, CartLink } from "./cart-link";
import { MobileNav } from "./mobile-nav";
import { mainNav } from "./nav-links";

export function SiteHeader() {
  return (
    <>
      <div className="bg-primary text-primary-fg">
        <Container className="flex h-8 items-center justify-center gap-4 text-[0.625rem] font-bold tracking-[0.16em] uppercase sm:justify-between">
          <p>{t.topStrip.left}</p>
          <p className="hidden sm:block">{t.topStrip.right}</p>
        </Container>
      </div>
      <header className="border-border bg-bg relative border-b">
        <Container className="flex h-18 items-center justify-between gap-4">
          <Link href="/" aria-label={t.a11y.home}>
            <Logo tagline />
          </Link>

          <nav aria-label={t.a11y.mainNav} className="hidden md:block">
            <ul className="flex items-center gap-7">
              {mainNav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-fg hover:decoration-accent-orange py-2 text-sm font-semibold underline decoration-transparent decoration-2 underline-offset-8 transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <ButtonLink href="/studio" size="sm" arrow className="hidden lg:inline-flex">
              {t.nav.startDesigning}
            </ButtonLink>
            <Suspense fallback={<CartLink count={0} />}>
              <CartCount />
            </Suspense>
            <MobileNav />
          </div>
        </Container>
      </header>
    </>
  );
}
