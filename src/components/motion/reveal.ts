import type { CSSProperties } from "react";

/**
 * Stagger for items in a grid row marked `data-reveal`: `style={revealDelay(i)}`.
 * Plain module (not "use client") so server components can call it.
 */
export function revealDelay(index: number, perRow = 4): CSSProperties {
  return { ["--reveal-delay" as string]: `${(index % perRow) * 70}ms` };
}
