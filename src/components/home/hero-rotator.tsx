"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionOk } from "@/components/motion/use-motion-ok";
import { t } from "@/content/strings";
import type { ProductCardData } from "@/lib/catalogue";
import type { CatalogueImage } from "@/lib/catalogue/image";
import { cn } from "@/lib/cn";
import { SHOW_PAUSE_BUTTONS } from "@/components/motion/pause-buttons";

const h = t.home;
const s = t.homeSections;
const STEP_MS = 1500; // the two prints take turns, so each changes every 3 s

/** Loads an image before it's shown, so a swap never flashes an empty frame. */
function preload(img: CatalogueImage, sizes: string): Promise<void> {
  return new Promise((resolve) => {
    const el = new Image();
    el.onload = el.onerror = () => resolve();
    if (img.srcSet) {
      el.sizes = sizes;
      el.srcset = img.srcSet;
    }
    el.src = img.src;
  });
}

type Slot = { cur: number; prev: number | null };

/**
 * The home hero's two pinned prints, cycling through real products (garments take turns, as
 * picked on the server). Pauses on hover, keyboard focus, a hidden tab and its Pause button; still
 * with reduced motion. With a fine pointer the prints follow it a little and the badge moves the
 * other way, like the client demo.
 */
export function HeroRotator({ cards }: { cards: ProductCardData[] }) {
  const half = Math.floor(cards.length / 2);
  const [slots, setSlots] = useState<[Slot, Slot]>([
    { cur: 0, prev: null },
    { cur: half, prev: null },
  ]);
  const motionOk = useMotionOk();
  const [paused, setPaused] = useState(false);
  const playing = motionOk && !paused;
  const hover = useRef(false);
  const turn = useRef(0);
  const next = useRef(Math.max(half, 1));
  const board = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const prints = useRef<(HTMLAnchorElement | null)[]>([]);

  const advance = useCallback(async () => {
    if (hover.current || document.hidden || cards.length < 3) return;
    const which = (turn.current++ % 2) as 0 | 1;
    const other = slots[which === 0 ? 1 : 0].cur;
    let n = (next.current + 1) % cards.length;
    if (n === other) n = (n + 1) % cards.length;
    next.current = n;
    const card = cards[n];
    if (card.image) await preload(card.image, which === 0 ? "34vw" : "24vw");
    setSlots((prev) => {
      const copy: [Slot, Slot] = [prev[0], prev[1]];
      copy[which] = { cur: n, prev: prev[which].cur };
      return copy;
    });
  }, [cards, slots]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => void advance(), STEP_MS);
    return () => window.clearInterval(id);
  }, [playing, advance]);

  // Pointer parallax (fine pointers only).
  useEffect(() => {
    const el = board.current;
    if (!el || !motionOk || !window.matchMedia("(pointer: fine)").matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 10;
      const y = ((e.clientY - r.top) / r.height - 0.5) * 10;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        prints.current.forEach((p, i) => {
          if (p) p.style.translate = `${x * (i ? 0.6 : 1)}px ${y * (i ? 0.6 : 1)}px`;
        });
        if (badge.current) badge.current.style.translate = `${-x * 0.4}px ${-y * 0.4}px`;
      });
    };
    const leave = () => {
      cancelAnimationFrame(frame);
      prints.current.forEach((p) => p && (p.style.translate = ""));
      if (badge.current) badge.current.style.translate = "";
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(frame);
    };
  }, [motionOk]);

  const print = (slot: Slot, i: 0 | 1, className: string) => {
    const card = cards[slot.cur];
    const before = slot.prev !== null ? cards[slot.prev] : null;
    return (
      <Link
        ref={(el) => {
          prints.current[i] = el;
        }}
        href={card.href}
        className={cn(
          "bg-surface absolute p-2 transition-[rotate,translate] duration-300 ease-out hover:rotate-0 sm:p-3",
          className,
        )}
      >
        <div className="bg-surface-muted relative aspect-square overflow-hidden">
          {before?.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={before.image.src}
              srcSet={before.image.srcSet}
              sizes={i === 0 ? "34vw" : "24vw"}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 size-full object-cover"
            />
          )}
          {card.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={card.href}
              src={card.image.src}
              srcSet={card.image.srcSet}
              sizes={i === 0 ? "(min-width: 1024px) 32vw, 66vw" : "(min-width: 1024px) 22vw, 44vw"}
              alt={card.image.alt}
              fetchPriority={i === 0 && slot.prev === null ? "high" : undefined}
              className={cn(
                "relative size-full object-cover",
                slot.prev !== null && "motion-safe:animate-photo-in",
              )}
            />
          )}
        </div>
        <span className="kicker text-fg mt-2 block truncate">
          {card.title} · {card.garmentName}
        </span>
      </Link>
    );
  };

  return (
    <div
      className="relative mx-3 lg:order-1 lg:mx-0"
      onPointerEnter={(e) => e.pointerType === "mouse" && (hover.current = true)}
      onPointerLeave={() => (hover.current = false)}
      onFocus={() => (hover.current = true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hover.current = false;
      }}
    >
      <div ref={board} className="bg-peach relative aspect-[4/5]">
        {print(slots[0], 0, "top-[7%] left-[7%] w-[68%] -rotate-2")}
        {print(slots[1], 1, "right-[6%] bottom-[6%] w-[46%] rotate-3")}
        {SHOW_PAUSE_BUTTONS && motionOk && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={!playing}
            className="kicker bg-surface/90 text-fg hover:bg-surface absolute bottom-3 left-3 z-20 inline-flex h-9 items-center gap-2 px-3"
          >
            <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
            {playing ? s.marqueePause : s.marqueePlay}
          </button>
        )}
      </div>
      <span
        ref={badge}
        aria-hidden="true"
        className="bg-yellow font-display text-fg absolute -top-6 -left-4 z-10 flex size-24 -rotate-12 items-center justify-center rounded-full p-3 text-center text-[0.625rem] leading-tight font-bold tracking-[0.12em] uppercase transition-[translate] duration-300 ease-out sm:size-28"
      >
        {h.heroBadge}
      </span>
      <span
        aria-hidden="true"
        className="bg-red text-primary-fg font-display absolute top-[38%] -right-3 z-10 rotate-6 px-4 py-3 text-xs font-bold tracking-[0.14em] uppercase transition-transform duration-300 motion-safe:hover:rotate-[10deg] sm:-right-4"
      >
        {h.heroTag} ↗
      </span>
    </div>
  );
}
