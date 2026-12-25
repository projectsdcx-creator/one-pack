import { cn } from "@/lib/cn";

/** Decorative line icons for the home page's audience cards: spark, sun, note, heart. */
export function AudienceIcon({ index, className }: { index: number; className?: string }) {
  const common = {
    viewBox: "0 0 32 32",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: cn("shrink-0", className),
  };
  switch (index % 4) {
    case 0: // spark: an idea
      return (
        <svg {...common}>
          <path d="M16 3v26M3 16h26M6.8 6.8l18.4 18.4M25.2 6.8 6.8 25.2" />
        </svg>
      );
    case 1: // sun: a day together
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="6" />
          <path d="M16 2v4M16 26v4M2 16h4M26 16h4M6.1 6.1l2.8 2.8M23.1 23.1l2.8 2.8M6.1 25.9l2.8-2.8M23.1 8.9l2.8-2.8" />
        </svg>
      );
    case 2: // music note: creators
      return (
        <svg {...common}>
          <path d="M12 24V7l14-3v17" />
          <circle cx="8.5" cy="24" r="3.5" fill="currentColor" />
          <circle cx="22.5" cy="21" r="3.5" fill="currentColor" />
        </svg>
      );
    default: // heart: you
      return (
        <svg {...common}>
          <path
            d="M16 27S4 19.5 4 11.5A6.5 6.5 0 0 1 16 8a6.5 6.5 0 0 1 12 3.5C28 19.5 16 27 16 27Z"
            fill="currentColor"
          />
        </svg>
      );
  }
}
