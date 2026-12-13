import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/ui/container";
import { t } from "@/content/strings";
import { Suspense } from "react";
import { CartCount, CartLink } from "./cart-link";
import { MobileNav } from "./mobile-nav";
import { mainNav } from "./nav-links";

export function SiteHeader() {
  return (
    <header className="relative">
      {/* Brand strip, as in OnePac's demo. */}
      <div className="on-dark bg-primary text-bg">
        <Container className="flex h-8 items-center justify-between gap-4 text-[9px] font-bold tracking-[0.16em] uppercase">
          <span>{t.brand.strip}</span>
          <span className="hidden sm:inline">{t.brand.stripRight}</span>
        </Container>
      </div>
      <div className="border-border bg-bg border-b">
        <Container className="flex h-20 items-center justify-between gap-4">
          <Link href="/" aria-label={t.a11y.home}>
            <Logo />
          </Link>

          <nav aria-label={t.a11y.mainNav} className="hidden md:block">
            <ul className="flex items-center gap-1">
              {mainNav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-primary hover:bg-primary-soft inline-flex min-h-11 items-center px-4 text-xs font-bold tracking-[0.08em] uppercase"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-1">
            <Suspense fallback={<CartLink count={0} />}>
              <CartCount />
            </Suspense>
            <MobileNav />
          </div>
        </Container>
      </div>
    </header>
  );
}
