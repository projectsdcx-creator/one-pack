import { t } from "@/content/strings";
import { cn } from "@/lib/cn";

/**
 * Text wordmark in the client demo's style: ONE●PAC, optionally with the tagline underneath.
 * TODO(onepac): replace with the vector logo (SVG) if OnePac has one.
 * The dot and tagline are decorative; screen readers get the plain name.
 */
export function Logo({ className, tagline = false }: { className?: string; tagline?: boolean }) {
  return (
    <span className={cn("font-display text-fg inline-flex flex-col leading-none", className)}>
      <span className="text-[1.6rem] font-bold tracking-[-0.08em]">
        <span aria-hidden="true">
          ONE
          <span className="bg-accent-red mx-[0.12em] inline-block size-[0.3em] -translate-y-[0.08em] rounded-full align-middle" />
          PAC
        </span>
        <span className="sr-only">OnePac</span>
      </span>
      {tagline && (
        <span aria-hidden="true" className="mt-1 text-[0.5625rem] font-bold tracking-[0.24em] uppercase">
          {t.brand.tagline}
        </span>
      )}
    </span>
  );
}
