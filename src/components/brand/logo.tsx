import { cn } from "@/lib/cn";
import { t } from "@/content/strings";

/**
 * Text wordmark: ONE●PAC with PRINT YOUR STORY underneath, as in OnePac's demo.
 * TODO(onepac): replace with the vector logo (SVG) if OnePac has one.
 * The dot and the tagline are decorative; screen readers get the plain name.
 */
export function Logo({ className, tagline = true }: { className?: string; tagline?: boolean }) {
  return (
    <span className={cn("text-primary inline-flex flex-col leading-none", className)}>
      <span aria-hidden="true" className="font-display text-[1.6rem] font-bold tracking-[-0.06em]">
        ONE<span className="text-red mx-[0.04em] align-[0.12em] text-[0.62em]">●</span>PAC
      </span>
      {tagline && (
        <span
          aria-hidden="true"
          className="font-display mt-1 text-[8.5px] font-bold tracking-[0.2em] uppercase"
        >
          {t.brand.tagline}
        </span>
      )}
      <span className="sr-only">OnePac</span>
    </span>
  );
}
