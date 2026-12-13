import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Container } from "./container";

export type BandTone = "cream" | "off" | "sand" | "peach" | "red" | "green";

const tones: Record<BandTone, string> = {
  cream: "bg-bg",
  off: "bg-surface",
  sand: "bg-surface-muted",
  peach: "bg-peach",
  // Only white text passes AA on red (4.56:1); headings inside turn white too.
  red: "bg-red text-white [&_:is(h1,h2,h3)]:text-white",
  green: "on-dark bg-primary text-primary-fg [&_:is(h1,h2,h3)]:text-primary-fg",
};

/**
 * A full-width section band with generous vertical space (about 110 px on desktop).
 * Pages alternate cream, off-white and sand; `last` lets a page run straight into the footer.
 */
export function Band({
  tone = "cream",
  last,
  className,
  children,
  ...props
}: ComponentProps<"section"> & { tone?: BandTone; last?: boolean }) {
  return (
    <section
      data-band-last={last ? "" : undefined}
      className={cn("py-16 lg:py-[110px]", tones[tone], className)}
      {...props}
    >
      <Container>{children}</Container>
    </section>
  );
}
