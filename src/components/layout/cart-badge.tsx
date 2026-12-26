"use client";

import { useState } from "react";

/**
 * The number on the cart icon. It bumps when the count goes up while the page is open (after
 * "Add to cart"), not on every page load. The link's label carries the count for screen readers.
 */
export function CartBadge({ count }: { count: number }) {
  // Compared with the previous render's count during render (React's pattern for this).
  const [seen, setSeen] = useState(count);
  const [bumps, setBumps] = useState(0);
  if (count !== seen) {
    setSeen(count);
    if (count > seen) setBumps((b) => b + 1);
  }
  if (count <= 0) return null;
  return (
    <span
      key={bumps} // a new element each time, so the animation plays again
      aria-hidden="true"
      className={`bg-primary text-primary-fg absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center px-1 text-xs font-bold ${bumps > 0 ? "motion-safe:animate-bump" : ""}`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
