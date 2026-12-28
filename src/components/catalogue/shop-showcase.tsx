"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionOk } from "@/components/motion/use-motion-ok";
import { ButtonLink } from "@/components/ui/button";
import { t } from "@/content/strings";
import type { ShowcaseData, ShowcaseItem } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import { formatChf } from "@/lib/money";
import { SHOW_PAUSE_BUTTONS } from "@/components/motion/pause-buttons";

const c = t.catalogue.showcase;
const TICK_MS = 1000; // one card changes per tick, so with six cards each changes every ~6 s
const SIZES = "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw";

type Photo = ShowcaseItem["photos"][number];
type View = { item: number; colour: string };
type CardState = View & { prev: View | null; pinned: boolean };

const photoOf = (item: ShowcaseItem, colour: string): Photo =>
  item.photos.find((p) => p.colourCode === colour) ?? item.photos[0];
const srcSet = (base: string) => `${base}/400.webp 400w, ${base}/800.webp 800w, ${base}/1200.webp 1200w`;
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

function preload(base: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.sizes = SIZES;
    img.srcset = srcSet(base);
    img.src = `${base}/800.webp`;
  });
}

/**
 * The shop's showcase (from the client demo): one card per garment that cycles through real
 * designs and colours by itself. Choosing a colour pins a card (with "Resume changing designs");
 * hovering or focusing pauses it; off-screen cards don't change; a section button pauses all.
 * Still with reduced motion. The first view is the same on server and client (no randomness).
 */
export function ShopShowcase({ data }: { data: ShowcaseData }) {
  const { garments, colours } = data;
  const [cards, setCards] = useState<CardState[]>(() =>
    // Card i starts on design i, so the six cards don't all open on the same design.
    garments.map((g, i) => {
      const item = i % g.items.length;
      return { item, colour: g.items[item].photos[0].colourCode, prev: null, pinned: false };
    }),
  );
  const motionOk = useMotionOk();
  const [paused, setPaused] = useState(false);
  const playing = motionOk && !paused;
  const hovered = useRef<boolean[]>(garments.map(() => false));
  const visible = useRef<boolean[]>(garments.map(() => false));
  const els = useRef<(HTMLElement | null)[]>([]);
  const turn = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) {
      visible.current = garments.map(() => true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = els.current.indexOf(e.target as HTMLElement);
          if (i >= 0) visible.current[i] = e.isIntersecting;
        }
      },
      { threshold: 0.1 },
    );
    els.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [garments]);

  const step = useCallback(async () => {
    if (busy.current || document.hidden) return;
    const active = garments
      .map((_, i) => i)
      .filter(
        (i) => visible.current[i] && !hovered.current[i] && !cards[i].pinned && garments[i].items.length > 1,
      );
    if (active.length === 0) return;
    const i = active[turn.current++ % active.length];
    const items = garments[i].items;
    let item = Math.floor(Math.random() * (items.length - 1));
    if (item >= cards[i].item) item += 1; // never the same design twice in a row
    const colour = pick(items[item].photos).colourCode;
    busy.current = true;
    await preload(photoOf(items[item], colour).base);
    busy.current = false;
    setCards((prev) =>
      prev.map((card, j) =>
        j === i && !card.pinned
          ? { item, colour, prev: { item: card.item, colour: card.colour }, pinned: false }
          : card,
      ),
    );
  }, [cards, garments]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => void step(), TICK_MS);
    return () => window.clearInterval(id);
  }, [playing, step]);

  const choose = (i: number, colour: string) =>
    setCards((prev) =>
      prev.map((card, j) =>
        j === i ? { ...card, colour, prev: { item: card.item, colour: card.colour }, pinned: true } : card,
      ),
    );
  const resume = (i: number) =>
    setCards((prev) => prev.map((card, j) => (j === i ? { ...card, pinned: false } : card)));

  if (garments.length === 0) return null;

  return (
    <section aria-labelledby="showcase-heading" className="mt-10">
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:gap-12">
        <div>
          <p className="kicker text-fg flex items-center gap-3">
            <span aria-hidden="true" className="bg-orange size-2 rounded-full" />
            {c.kicker}
          </p>
          <h2
            id="showcase-heading"
            className="mt-4 text-[clamp(2.25rem,5vw,3.5rem)] leading-[0.95] font-bold tracking-[-0.065em]"
          >
            {c.title.before} <em>{c.title.accent}</em>
          </h2>
        </div>
        <p className="text-fg-muted max-w-md lg:pb-2">{c.body}</p>
      </div>

      <div className="border-border mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <p className="text-fg-muted text-sm">{c.label}</p>
        {SHOW_PAUSE_BUTTONS && motionOk && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={!playing}
            className="kicker border-border-strong text-fg hover:bg-primary-soft inline-flex h-10 items-center gap-2 border px-3"
          >
            <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
            {playing ? c.pause : c.play}
          </button>
        )}
      </div>

      <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {garments.map((g, i) => {
          const card = cards[i];
          const item = g.items[card.item];
          const photo = photoOf(item, card.colour);
          const before = card.prev ? photoOf(g.items[card.prev.item], card.prev.colour) : null;
          const href = `${item.href}?colour=${photo.colourCode}`;
          const available = colours.filter((col) => item.photos.some((p) => p.colourCode === col.code));
          const colourName = colours.find((col) => col.code === photo.colourCode)?.name ?? "";
          return (
            <li
              key={g.slug}
              ref={(el) => {
                els.current[i] = el;
              }}
              className="border-border bg-surface flex flex-col border"
              onPointerEnter={(e) => e.pointerType === "mouse" && (hovered.current[i] = true)}
              onPointerLeave={() => (hovered.current[i] = false)}
              onFocus={() => (hovered.current[i] = true)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hovered.current[i] = false;
              }}
            >
              <Link
                href={href}
                className="group bg-surface-muted relative block aspect-square overflow-hidden"
              >
                {before && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`${before.base}/800.webp`}
                    srcSet={srcSet(before.base)}
                    sizes={SIZES}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 size-full object-cover"
                  />
                )}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={photo.base}
                  src={`${photo.base}/800.webp`}
                  srcSet={srcSet(photo.base)}
                  sizes={SIZES}
                  alt={`${item.title} ${g.name}, ${colourName}`}
                  loading={i < 3 ? "eager" : "lazy"}
                  className={cn(
                    "relative size-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.04]",
                    before && "motion-safe:animate-photo-in",
                  )}
                />
                <span className="kicker bg-bg text-fg absolute top-3 left-3 px-3 py-2 text-[0.625rem]">
                  {c.badge}
                </span>
              </Link>
              <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-fg text-2xl leading-none font-bold tracking-[-0.04em]">{g.name}</h3>
                  <p className="text-fg shrink-0 text-sm font-bold">
                    <span className="text-fg-muted font-normal">{c.from} </span>
                    {formatChf(g.fromRappen)}
                  </p>
                </div>
                <p className="text-fg-muted -mt-2 truncate text-sm">
                  <Link href={href} className="hover:text-primary hover:underline">
                    {item.title}
                  </Link>
                </p>
                <fieldset>
                  <legend className="kicker text-fg mb-2 text-[0.625rem]">
                    {c.colour}: <span className="text-fg-muted">{colourName}</span>
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {available.map((col) => (
                      <button
                        key={col.code}
                        type="button"
                        aria-label={col.name}
                        aria-pressed={col.code === photo.colourCode}
                        title={col.name}
                        onClick={() => choose(i, col.code)}
                        style={{ backgroundColor: col.hex }}
                        className="border-border-strong aria-pressed:ring-primary ring-offset-surface size-8 rounded-full border ring-offset-2 transition-transform aria-pressed:ring-2 motion-safe:hover:scale-110"
                      />
                    ))}
                  </div>
                </fieldset>
                <div className="mt-auto flex flex-col gap-3 pt-2">
                  <ButtonLink href={href} arrow className="justify-between">
                    {c.view}
                  </ButtonLink>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/shop/${g.slug}`}
                      className="kicker text-fg decoration-orange hover:decoration-primary underline decoration-2 underline-offset-8"
                    >
                      {c.all(g.designCount)} ↗
                    </Link>
                    {card.pinned && motionOk && (
                      <button
                        type="button"
                        onClick={() => resume(i)}
                        className="kicker text-fg-muted hover:text-primary inline-flex min-h-9 items-center gap-1"
                      >
                        <span aria-hidden="true">↻</span> {c.resume}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
