"use client";

import { useState } from "react";
import { t } from "@/content/strings";
import { cn } from "@/lib/cn";
import { SHOW_PAUSE_BUTTONS } from "@/components/motion/pause-buttons";

const COPIES = 4; // the track moves by half its width: two identical halves, wide enough for big screens

/**
 * The moving line at the top of every shop page (dark green, like the demo's strip). It pauses on
 * hover, on keyboard focus (the strip is a focusable region) and with its Pause button. Screen readers get the lines once (the
 * first copy); the other copies are hidden and inert. With reduced motion it stands still and
 * scrolls sideways instead.
 */
export function Ticker() {
  const [paused, setPaused] = useState(false);
  const items = t.ticker.items;
  return (
    <div className="on-dark bg-primary text-bg group/ticker relative flex h-8 items-center">
      <div
        role="region"
        aria-label={t.ticker.label}
        // Focusable: keyboard users can scroll it when it stands still, and focus pauses it.
        tabIndex={0}
        className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_3%,#000_97%,transparent)] -outline-offset-2 motion-reduce:overflow-x-auto"
      >
        <div
          className={cn(
            "motion-safe:animate-ticker flex w-max group-focus-within/ticker:[animation-play-state:paused] group-hover/ticker:[animation-play-state:paused]",
            paused && "[animation-play-state:paused]",
          )}
        >
          {Array.from({ length: COPIES }, (_, copy) => (
            <ul
              key={copy}
              aria-hidden={copy > 0 || undefined}
              inert={copy > 0 || undefined}
              className={cn("flex shrink-0 items-center", copy > 0 && "motion-reduce:hidden")}
            >
              {items.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-6 pr-6 text-[10px] font-bold tracking-[0.16em] whitespace-nowrap uppercase"
                >
                  <span>{item}</span>
                  <span aria-hidden="true" className="text-yellow">
                    ✳
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      {SHOW_PAUSE_BUTTONS && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          aria-label={paused ? t.ticker.play : t.ticker.pause}
          title={paused ? t.ticker.play : t.ticker.pause}
          className="hover:text-yellow flex h-8 w-10 shrink-0 items-center justify-center text-[10px] motion-reduce:hidden"
        >
          <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
        </button>
      )}
    </div>
  );
}
