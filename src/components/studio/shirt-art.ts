import { mostReadable } from "@/lib/color";
import type { Side } from "@/lib/studio/geometry";

/**
 * A flat T-shirt, front and back, drawn in code (no 3D, no photos to license): the studio's
 * editing stage and the picture saved with a design for the cart. The whole drawing is
 * ART_SIZE × ART_SIZE units; the print area sits on the chest at PRINT_BOX, about where a
 * 30 cm wide print lands on a size M shirt.
 */
export const ART_SIZE = 600;

/** Print area per side: top-left corner and width in drawing units (height follows its aspect). */
export const PRINT_BOX: Record<Side, { x: number; y: number; width: number }> = {
  FRONT: { x: 213, y: 118, width: 174 },
  BACK: { x: 213, y: 100, width: 174 },
};

/** The part the editor shows: the torso with the sleeves cut, so the print area is large, plus
 * room at the top and left for the rulers. */
export const STAGE_VIEW = { x: 125, y: 12, width: 350, height: 438 };

/** Background of the stage and of the cart picture (the "sand" colour token). */
export const BACKDROP = "#ece5d4";

const BODY_REST =
  "L452 80 Q512 112 550 172 L494 226 L452 190 Q446 340 458 502 Q300 514 142 502 Q154 340 148 190 L106 226 L50 172 Q88 112 148 80 Z";
const NECK: Record<Side, string> = {
  FRONT: "M245 48 C262 90 338 90 355 48",
  BACK: "M245 48 C268 64 332 64 355 48",
};
const NECK_EDGE: Record<Side, string> = {
  FRONT: "M238 50 C257 101 343 101 362 50",
  BACK: "M238 51 C264 73 336 73 362 51",
};
/** Inside of the back collar, seen through the front neck opening. */
const NECK_INSIDE = "M245 48 C262 90 338 90 355 48 C330 62 270 62 245 48 Z";
const SEAMS = "M148 80 Q162 136 150 190 M452 80 Q438 136 450 190";
const STITCHES = "M60 163 L114 216 M540 163 L486 216 M144 489 Q300 501 456 489";
const FOLDS = "M172 232 Q204 336 182 474 M428 232 Q396 336 418 474";

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * The shirt as SVG markup. Everything in it is constant except the colour (checked to be a hex
 * value) and the id prefix (letters and digits only), so it is safe to put into the page.
 */
export function shirtSvg(
  side: Side,
  colour: string,
  opts: { id: string; view?: { x: number; y: number; width: number; height: number } },
): string {
  const hex = HEX.test(colour) ? colour : "#ffffff";
  const id = opts.id.replace(/[^a-z0-9]/gi, "") || "shirt";
  const v = opts.view ?? { x: 0, y: 0, width: ART_SIZE, height: ART_SIZE };
  const body = `${NECK[side]} ${BODY_REST}`;
  // A visible outline on light shirts, a subtle one on dark shirts.
  const light = mostReadable(hex, ["#111111", "#ffffff"]) === "#111111";
  const outline = light ? "#0000003d" : "#ffffff40";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.x} ${v.y} ${v.width} ${v.height}" width="${v.width}" height="${v.height}">
<defs>
<clipPath id="${id}c"><path d="${body}"/></clipPath>
<linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".24"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>
<linearGradient id="${id}v" y1="0" y2="1" x1="0" x2="0"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient>
<radialGradient id="${id}h" cx="300" cy="250" r="210" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<filter id="${id}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
</defs>
<path d="${body}" fill="${hex}"/>
${side === "FRONT" ? `<path d="${NECK_INSIDE}" fill="${hex}"/><path d="${NECK_INSIDE}" fill="#000" fill-opacity=".28"/>` : ""}
<g clip-path="url(#${id}c)">
<rect x="40" y="40" width="520" height="480" fill="url(#${id}s)"/>
<rect x="40" y="40" width="520" height="480" fill="url(#${id}v)"/>
<rect x="40" y="40" width="520" height="480" fill="url(#${id}h)"/>
<path d="${FOLDS}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="10" stroke-linecap="round" filter="url(#${id}b)"/>
<path d="${SEAMS}" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="2"/>
<path d="${STITCHES}" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="1.5" stroke-dasharray="5 4"/>
</g>
<path d="${NECK[side]}" fill="none" stroke="${hex}" stroke-width="14"/>
<path d="${NECK[side]}" fill="none" stroke="#000" stroke-opacity=".1" stroke-width="14"/>
<path d="${NECK_EDGE[side]}" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="1.5"/>
<path d="${body}" fill="none" stroke="${outline}" stroke-width="2" stroke-linejoin="round"/>
</svg>`;
}

/**
 * The picture saved with a design (cart, order, job sheet): the whole shirt in its colour with
 * the print on it, as a 600 × 600 PNG data URL.
 */
export async function mockupPng(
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
  const shirt = new Image();
  shirt.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(shirtSvg(side, colour, { id: "m" }))}`;
  await shirt.decode();
  ctx.drawImage(shirt, 0, 0, ART_SIZE, ART_SIZE);
  if (print) {
    const box = PRINT_BOX[side];
    ctx.drawImage(print, box.x, box.y, box.width, box.width / aspect);
  }
  return canvas.toDataURL("image/png");
}
