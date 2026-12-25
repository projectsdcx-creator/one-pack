"use client";

import Link from "next/link";
import { useState } from "react";
import { CatalogueImg } from "@/components/catalogue/catalogue-img";
import { t } from "@/content/strings";
import type { ProductCardData } from "@/lib/catalogue";
import { cn } from "@/lib/cn";

/**
 * A slowly moving strip of product photos (home page). It pauses on hover, on keyboard focus
 * and with its Pause button. With reduced motion it doesn't move at all and becomes a row that
 * scrolls sideways. The list is drawn twice for a seamless loop; the copy is inert and hidden
 * from screen readers.
 */
export function PhotoMarquee({ cards }: { cards: ProductCardData[] }) {
  const [paused, setPaused] = useState(false);
  if (cards.length === 0) return null;

  const list = (copy: boolean) => (
    <ul
      className="flex shrink-0 gap-4 pr-4"
      aria-hidden={copy || undefined}
      inert={copy || undefined}
      aria-label={copy ? undefined : t.homeSections.marqueeLabel}
    >
      {cards.map((c) => (
        <li key={c.href} className="w-44 shrink-0 sm:w-56">
          <Link href={c.href} className="group block">
            <div className="bg-surface-muted aspect-square overflow-hidden">
              {c.image && (
                <CatalogueImg
                  image={c.image}
                  sizes="224px"
                  className="transition-transform duration-300 group-hover:scale-[1.04]"
                />
              )}
            </div>
            <p className="kicker text-fg-muted mt-3 text-[0.625rem]">{c.garmentName}</p>
            <p className="text-fg mt-1 truncate text-sm font-bold tracking-[-0.02em]">{c.title}</p>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="group/marquee">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          className="kicker border-border-strong text-fg hover:bg-primary-soft inline-flex h-9 items-center gap-2 border px-3 motion-reduce:hidden"
        >
          <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
          {paused ? t.homeSections.marqueePlay : t.homeSections.marqueePause}
        </button>
      </div>
      <div className="mt-6 overflow-hidden motion-reduce:overflow-x-auto">
        <div
          className={cn(
            "motion-safe:animate-marquee flex w-max group-focus-within/marquee:[animation-play-state:paused] group-hover/marquee:[animation-play-state:paused]",
            paused && "[animation-play-state:paused]",
          )}
        >
          {list(false)}
          <div className="contents motion-reduce:hidden">{list(true)}</div>
        </div>
      </div>
    </div>
  );
}
