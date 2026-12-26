import { mostReadable } from "@/lib/color";
import type { Side } from "@/lib/studio/geometry";

/**
 * Flat garments drawn in code (no 3D, no photos to license): the studio's editing stage and the
 * picture saved with a design for the cart. Each drawing is ART_SIZE × ART_SIZE units, front and
 * back, filled with the garment colour. The print area sits at `printBox` (top-left corner and
 * width; the height follows the print area's aspect), about where it lands on the real garment.
 */
export const ART_SIZE = 600;

/** Background of the cart picture (the "sand" colour token). */
export const BACKDROP = "#ece5d4";

type View = { x: number; y: number; width: number; height: number };

interface ArtSide {
  /** The garment's outline, filled with its colour. */
  body: string;
  /** Inside parts seen through an opening (the back of a collar): darker. */
  inside?: string;
  /** An opening seen above the trims (the inside of a hood): darker. */
  opening?: string;
  /** Pieces sewn on top (cuffs, waistband, pocket, hood, brim): garment colour, a touch darker. */
  trims?: string[];
  /** Ribbed edges drawn as a thick line (necklines, armholes, handles). */
  bands?: { d: string; width: number }[];
  seams?: string;
  stitches?: string;
  folds?: string;
  /** Small dark details (eyelets). */
  dots?: { x: number; y: number; r: number }[];
}

export interface GarmentArt {
  sides: Record<Side, ArtSide>;
  printBox: Record<Side, { x: number; y: number; width: number }>;
  /** The part the editor shows, with room at the top and left for the rulers. */
  view: View;
}

// ── T-shirt ──────────────────────────────────────────────────────────────────
const TEE_REST =
  "L452 80 Q512 112 550 172 L494 226 L452 190 Q446 340 458 502 Q300 514 142 502 Q154 340 148 190 L106 226 L50 172 Q88 112 148 80 Z";
const TEE_NECK = { FRONT: "M245 48 C262 90 338 90 355 48", BACK: "M245 48 C268 64 332 64 355 48" };
const TEE_NECK_EDGE = { FRONT: "M238 50 C257 101 343 101 362 50", BACK: "M238 51 C264 73 336 73 362 51" };
const TEE_SIDE = (side: Side): ArtSide => ({
  body: `${TEE_NECK[side]} ${TEE_REST}`,
  inside: side === "FRONT" ? "M245 48 C262 90 338 90 355 48 C330 62 270 62 245 48 Z" : undefined,
  bands: [{ d: TEE_NECK[side], width: 14 }],
  seams: `M148 80 Q162 136 150 190 M452 80 Q438 136 450 190 ${TEE_NECK_EDGE[side]}`,
  stitches: "M60 163 L114 216 M540 163 L486 216 M144 489 Q300 501 456 489",
  folds: "M172 232 Q204 336 182 474 M428 232 Q396 336 418 474",
});

// ── Sweatshirt (long sleeves, ribbed cuffs and waistband) ────────────────────
const SWEAT_REST =
  "L455 82 Q520 110 548 230 L590 452 L530 466 L486 268 L458 214 Q452 350 458 476 L460 512 L140 512 L142 476 Q148 350 142 214 L114 268 L70 466 L10 452 L52 230 Q80 110 145 82 Z";
const SWEAT_NECK = { FRONT: "M245 50 C262 92 338 92 355 50", BACK: "M245 50 C268 66 332 66 355 50" };
const SWEAT_NECK_EDGE = { FRONT: "M238 52 C257 103 343 103 362 52", BACK: "M238 53 C264 75 336 75 362 53" };
const RIBS = [
  "M14 430 L74 444 L70 466 L10 452 Z",
  "M586 430 L526 444 L530 466 L590 452 Z",
  "M142 478 L458 478 L460 512 L140 512 Z",
];
const SWEAT_SIDE = (side: Side): ArtSide => ({
  body: `${SWEAT_NECK[side]} ${SWEAT_REST}`,
  inside: side === "FRONT" ? "M245 50 C262 92 338 92 355 50 C330 64 270 64 245 50 Z" : undefined,
  trims: RIBS,
  bands: [{ d: SWEAT_NECK[side], width: 15 }],
  seams: `M145 82 Q160 150 142 214 M455 82 Q440 150 458 214 ${SWEAT_NECK_EDGE[side]}`,
  stitches: "M14 430 L74 444 M586 430 L526 444 M142 478 L458 478",
  folds:
    "M176 240 Q206 340 184 460 M424 240 Q394 340 416 460 M66 300 Q88 360 78 420 M534 300 Q512 360 522 420",
});

// ── Hoodie (hood, drawstrings and kangaroo pocket at the front; hood lying flat at the back) ──
const HOODIE_REST = SWEAT_REST;
const HOODIE_FRONT: ArtSide = {
  body: `M240 66 C262 82 338 82 360 66 ${HOODIE_REST}`,
  trims: [
    ...RIBS,
    "M196 92 C196 18 404 18 404 92 C390 112 210 112 196 92 Z",
    "M198 352 L402 352 L432 470 L168 470 Z",
  ],
  opening: "M236 84 C244 36 356 36 364 84 L300 132 Z",
  bands: [
    { d: "M282 118 L278 206", width: 3 },
    { d: "M318 118 L322 206", width: 3 },
  ],
  seams: "M145 82 Q160 150 142 214 M455 82 Q440 150 458 214 M236 84 L300 132 L364 84",
  stitches: "M14 430 L74 444 M586 430 L526 444 M142 478 L458 478 M204 360 L396 360",
  folds:
    "M176 240 Q206 330 186 340 M424 240 Q394 330 414 340 M66 300 Q88 360 78 420 M534 300 Q512 360 522 420",
};
const HOODIE_BACK: ArtSide = {
  body: `M240 60 C268 72 332 72 360 60 ${HOODIE_REST}`,
  trims: [...RIBS, "M204 80 C204 24 396 24 396 80 L382 172 Q300 198 218 172 Z"],
  seams: "M145 82 Q160 150 142 214 M455 82 Q440 150 458 214 M300 30 L300 188",
  stitches: "M14 430 L74 444 M586 430 L526 444 M142 478 L458 478",
  folds:
    "M176 240 Q206 340 184 460 M424 240 Q394 340 416 460 M66 300 Q88 360 78 420 M534 300 Q512 360 522 420",
};

// ── Sleeveless top ───────────────────────────────────────────────────────────
const TANK_NECK = { FRONT: "M265 40 C272 140 328 140 335 40", BACK: "M265 40 C275 76 325 76 335 40" };
const TANK_REST =
  "L385 40 Q398 180 442 232 Q448 360 452 505 Q300 516 148 505 Q152 360 158 232 Q202 180 215 40 Z";
const TANK_SIDE = (side: Side): ArtSide => ({
  body: `${TANK_NECK[side]} ${TANK_REST}`,
  inside: side === "FRONT" ? "M265 40 C272 140 328 140 335 40 C320 64 280 64 265 40 Z" : undefined,
  bands: [
    { d: TANK_NECK[side], width: 9 },
    { d: "M215 40 Q202 180 158 232", width: 9 },
    { d: "M385 40 Q398 180 442 232", width: 9 },
  ],
  seams: "M215 40 L265 40 M335 40 L385 40",
  stitches: "M150 492 Q300 503 450 492",
  folds: "M180 260 Q206 350 186 470 M420 260 Q394 350 414 470",
});

// ── Cap (seen from the front) ────────────────────────────────────────────────
const CAP_SIDE: ArtSide = {
  body: "M140 330 C140 170 220 120 300 120 C380 120 460 170 460 330 Z",
  trims: [
    "M108 330 C200 310 400 310 492 330 C474 376 126 376 108 330 Z",
    "M291 118 a9 7 0 1 0 18 0 a9 7 0 1 0 -18 0 Z",
  ],
  seams: "M300 124 L300 330 M300 124 C250 162 214 240 204 330 M300 124 C350 162 386 240 396 330",
  stitches: "M122 336 C200 320 400 320 478 336 M116 346 C200 330 400 330 484 346",
  dots: [
    { x: 228, y: 186, r: 3.5 },
    { x: 372, y: 186, r: 3.5 },
  ],
};

// ── Tote bag ─────────────────────────────────────────────────────────────────
const BAG_SIDE: ArtSide = {
  body: "M180 200 L420 200 L428 470 L172 470 Z",
  inside: "M250 200 C250 92 350 92 350 200 L338 200 C338 106 262 106 262 200 Z",
  bands: [{ d: "M232 202 C232 66 368 66 368 202", width: 14 }],
  trims: ["M180 200 L420 200 L421 220 L179 220 Z"],
  stitches: "M180 228 L420 228 M176 460 L424 460",
  folds: "M200 260 Q214 360 200 450 M400 260 Q386 360 400 450",
};

const TSHIRT: GarmentArt = {
  sides: { FRONT: TEE_SIDE("FRONT"), BACK: TEE_SIDE("BACK") },
  printBox: { FRONT: { x: 213, y: 118, width: 174 }, BACK: { x: 213, y: 100, width: 174 } },
  view: { x: 125, y: 12, width: 350, height: 438 },
};

/** Drawings by garment code (seed codes). Unknown garments use the T-shirt. */
const ART: Record<string, GarmentArt> = {
  TSHIRT,
  SWEAT: {
    sides: { FRONT: SWEAT_SIDE("FRONT"), BACK: SWEAT_SIDE("BACK") },
    printBox: { FRONT: { x: 213, y: 122, width: 174 }, BACK: { x: 213, y: 102, width: 174 } },
    view: { x: 125, y: 14, width: 350, height: 438 },
  },
  HOODIEF: {
    sides: { FRONT: HOODIE_FRONT, BACK: HOODIE_BACK },
    printBox: { FRONT: { x: 213, y: 148, width: 174 }, BACK: { x: 213, y: 206, width: 174 } },
    view: { x: 125, y: 4, width: 350, height: 438 },
  },
  HOODIEB: {
    sides: { FRONT: HOODIE_FRONT, BACK: HOODIE_BACK },
    printBox: { FRONT: { x: 213, y: 148, width: 174 }, BACK: { x: 213, y: 206, width: 174 } },
    view: { x: 125, y: 4, width: 350, height: 470 },
  },
  SLEEVELESS: {
    sides: { FRONT: TANK_SIDE("FRONT"), BACK: TANK_SIDE("BACK") },
    printBox: { FRONT: { x: 213, y: 152, width: 174 }, BACK: { x: 213, y: 112, width: 174 } },
    view: { x: 125, y: 20, width: 350, height: 438 },
  },
  CAP: {
    sides: { FRONT: CAP_SIDE, BACK: CAP_SIDE },
    // 10 × 6 cm on the front panels, at 15 units per cm.
    printBox: { FRONT: { x: 225, y: 196, width: 150 }, BACK: { x: 225, y: 196, width: 150 } },
    view: { x: 92, y: 96, width: 416, height: 300 },
  },
  BAG: {
    sides: { FRONT: BAG_SIDE, BACK: BAG_SIDE },
    printBox: { FRONT: { x: 213, y: 244, width: 174 }, BACK: { x: 213, y: 244, width: 174 } },
    view: { x: 150, y: 44, width: 300, height: 440 },
  },
};

export function garmentArt(code: string): GarmentArt {
  return ART[code] ?? TSHIRT;
}

const HEX = /^#[0-9a-f]{6}$/i;
const SHADE = 'x="-10" y="-10" width="620" height="620"';

/**
 * A garment as SVG markup. Everything in it is constant except the colour (checked to be a hex
 * value) and the id prefix (letters and digits only), so it is safe to put into the page.
 */
export function garmentSvg(
  art: GarmentArt,
  side: Side,
  colour: string,
  opts: { id: string; view?: View },
): string {
  const hex = HEX.test(colour) ? colour : "#ffffff";
  const id = opts.id.replace(/[^a-z0-9]/gi, "") || "g";
  const v = opts.view ?? { x: 0, y: 0, width: ART_SIZE, height: ART_SIZE };
  const a = art.sides[side];
  // A visible outline on light garments, a subtle one on dark garments.
  const light = mostReadable(hex, ["#111111", "#ffffff"]) === "#111111";
  const outline = light ? "#0000003d" : "#ffffff40";
  const stroke = (d: string | undefined, attrs: string) => (d ? `<path d="${d}" fill="none" ${attrs}/>` : "");
  const trims = (a.trims ?? [])
    .map(
      (d) =>
        `<path d="${d}" fill="${hex}"/><path d="${d}" fill="#000" fill-opacity=".09"/><path d="${d}" fill="none" stroke="${outline}" stroke-width="1.5" stroke-linejoin="round"/>`,
    )
    .join("");
  const bands = (a.bands ?? [])
    .map(
      (b) =>
        `<path d="${b.d}" fill="none" stroke="${hex}" stroke-width="${b.width}" stroke-linecap="round"/><path d="${b.d}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="${b.width}" stroke-linecap="round"/>`,
    )
    .join("");
  const dots = (a.dots ?? [])
    .map((d) => `<circle cx="${d.x}" cy="${d.y}" r="${d.r}" fill="#000" fill-opacity=".45"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.x} ${v.y} ${v.width} ${v.height}" width="${v.width}" height="${v.height}">
<defs>
<clipPath id="${id}c"><path d="${a.body}"/></clipPath>
<linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".24"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>
<linearGradient id="${id}v" y1="0" y2="1" x1="0" x2="0"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient>
<radialGradient id="${id}h" cx="300" cy="250" r="210" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<filter id="${id}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
</defs>
${a.inside ? `<path d="${a.inside}" fill="${hex}"/><path d="${a.inside}" fill="#000" fill-opacity=".3"/>` : ""}
<path d="${a.body}" fill="${hex}"/>
<g clip-path="url(#${id}c)">
<rect ${SHADE} fill="url(#${id}s)"/>
<rect ${SHADE} fill="url(#${id}v)"/>
<rect ${SHADE} fill="url(#${id}h)"/>
${stroke(a.folds, `stroke="#000" stroke-opacity=".16" stroke-width="10" stroke-linecap="round" filter="url(#${id}b)"`)}
</g>
${trims}
${a.opening ? `<path d="${a.opening}" fill="${hex}"/><path d="${a.opening}" fill="#000" fill-opacity=".3"/>` : ""}
${bands}
${stroke(a.seams, 'stroke="#000" stroke-opacity=".18" stroke-width="2"')}
${stroke(a.stitches, 'stroke="#000" stroke-opacity=".2" stroke-width="1.5" stroke-dasharray="5 4"')}
${dots}
<path d="${a.body}" fill="none" stroke="${outline}" stroke-width="2" stroke-linejoin="round"/>
</svg>`;
}

/**
 * The picture saved with a design (cart, order, job sheet): the whole garment in its colour with
 * the print on it, as a 600 × 600 PNG data URL.
 */
export async function mockupPng(
  art: GarmentArt,
  side: Side,
  colour: string,
  print: HTMLCanvasElement | null,
  /** Width / height of the print area. */
  aspect: number,
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = ART_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2D canvas");
  ctx.fillStyle = BACKDROP;
  ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(garmentSvg(art, side, colour, { id: "m" }))}`;
  await img.decode();
  ctx.drawImage(img, 0, 0, ART_SIZE, ART_SIZE);
  if (print) {
    const box = art.printBox[side];
    ctx.drawImage(print, box.x, box.y, box.width, box.width / aspect);
  }
  return canvas.toDataURL("image/png");
}
