import { cn } from "@/lib/cn";

/**
 * Flat garment drawings for the home page and empty states, in the client demo's style.
 * They fill with currentColor; set the colour with a text-* class. Decorative only.
 */
const TEE =
  "M140 20 C160 42 240 42 260 20 L340 52 L392 132 L336 166 L314 140 L314 424 L86 424 L86 140 L64 166 L8 132 L60 52 Z";
const SWEAT =
  "M140 30 C160 52 240 52 260 30 L336 58 L370 150 L392 384 L346 392 L318 176 L316 424 L84 424 L82 176 L54 392 L8 384 L30 150 L64 58 Z";
const TANK =
  "M150 18 C168 70 232 70 250 18 L296 26 C296 96 312 132 332 156 L332 424 L68 424 L68 156 C88 132 104 96 104 26 Z";

type Kind = "tee" | "sweat" | "hoodie" | "tank" | "cap";

function kindOf(code: string): Kind {
  if (code.startsWith("HOODIE")) return "hoodie";
  if (code === "SWEAT") return "sweat";
  if (code === "SLEEVELESS") return "tank";
  if (code === "CAP") return "cap";
  return "tee";
}

const detail = {
  fill: "none",
  stroke: "var(--color-bg)",
  strokeOpacity: 0.35,
  strokeWidth: 5,
  strokeLinecap: "round",
} as const;

export function GarmentIcon({ code, className }: { code: string; className?: string }) {
  const kind = kindOf(code);
  return (
    <svg viewBox="0 0 400 440" aria-hidden="true" focusable="false" className={cn("block", className)}>
      {kind === "tee" && (
        <>
          <path d={TEE} fill="currentColor" />
          <path d="M140 20 C160 52 240 52 260 20" {...detail} />
        </>
      )}
      {(kind === "sweat" || kind === "hoodie") && (
        <>
          <path d={SWEAT} fill="currentColor" />
          <path d="M92 404 H308 M58 372 L46 370 M342 372 L354 370" {...detail} />
          {kind === "sweat" && <path d="M140 30 C160 62 240 62 260 30" {...detail} />}
        </>
      )}
      {kind === "hoodie" && (
        <>
          <path d="M128 40 C112 -14 288 -14 272 40 C252 86 148 86 128 40 Z" fill="currentColor" />
          <path d="M150 44 C162 70 238 70 250 44" {...detail} />
          <path d="M184 70 V128 M216 70 V128" {...detail} />
          <path d="M136 290 H264 L286 372 H114 Z" {...detail} />
        </>
      )}
      {kind === "tank" && (
        <>
          <path d={TANK} fill="currentColor" />
          <path d="M150 18 C168 78 232 78 250 18" {...detail} />
        </>
      )}
      {kind === "cap" && (
        <>
          <path d="M70 300 C70 150 330 150 330 300 Z" fill="currentColor" />
          <path
            d="M40 300 H360 C392 300 396 330 360 336 C280 350 120 348 40 330 C18 326 18 300 40 300 Z"
            fill="currentColor"
          />
          <circle cx="200" cy="168" r="14" fill="currentColor" />
          <path
            d="M200 182 V300 M130 196 C150 240 156 270 156 300 M270 196 C250 240 244 270 244 300"
            {...detail}
          />
          <path d="M60 318 C140 332 260 332 340 318" {...detail} />
        </>
      )}
    </svg>
  );
}
