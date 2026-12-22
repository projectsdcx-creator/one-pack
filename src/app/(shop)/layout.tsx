import { Analytics } from "@/components/monitoring/analytics";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { SkipLink } from "@/components/layout/skip-link";

/** The public shop's chrome: skip link, header with cart, footer with the Impressum link. */
export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SkipLink />
      <SiteHeader />
      {/* Bottom padding keeps content off the footer, except on pages that end in a full-width band (data-flush-footer). */}
      {/* At least a screen tall: the footer starts below the fold, so content streaming in doesn't move it into view. */}
      <main id="main" tabIndex={-1} className="min-h-svh flex-1 pb-16 focus:outline-none has-[[data-flush-footer]]:pb-0">
        {children}
      </main>
      <SiteFooter />
      <Analytics />
    </>
  );
}
