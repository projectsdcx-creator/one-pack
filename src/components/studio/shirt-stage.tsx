"use client";

import { useId, type ReactNode } from "react";
import { mostReadable } from "@/lib/color";
import type { Side } from "@/lib/studio/geometry";
import { garmentSvg, type GarmentArt } from "./shirt-art";

const pct = (n: number) => `${n * 100}%`;
/** Ruler bands along the top and left edges, in drawing units. */
const BAND = 12;
const MAT = "#133e2d"; // the brand's dark green, like a printer's cutting mat
const BAND_FILL = "#0e3023";
const TICK = "#f7f3e9";

/**
 * The studio's workbench: a flat garment in the chosen colour lying on a green cutting mat with a
 * centimetre grid, and rulers along the top and left edges that measure the print area (0 at its
 * top-left corner). The editor canvas (children) fills the dashed print area, so customers edit
 * right on the shirt, as on dinschrift.ch. Mat, rulers and shirt are decoration; the editor
 * carries the labels.
 */
export function ShirtStage({
  art,
  side,
  garmentHex,
  widthCm,
  heightCm,
  children,
}: {
  art: GarmentArt;
  side: Side;
  garmentHex: string;
  /** Size of the print area. */
  widthCm: number;
  heightCm: number;
  children: ReactNode;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const v = art.view;
  const viewBox = `${v.x} ${v.y} ${v.width} ${v.height}`;
  const box = art.printBox[side];
  const cm = box.width / widthCm; // drawing units per centimetre
  const height = heightCm * cm;
  const guide = mostReadable(garmentHex, ["#1e2921", "#ffffff"]) === "#1e2921" ? "#1e292173" : "#ffffffa6";
  const tick = (n: number) => (n % 10 === 0 ? 7 : n % 5 === 0 ? 5 : 3);
  return (
    <div
      className="rounded-card relative w-full overflow-hidden"
      style={{ aspectRatio: `${v.width} / ${v.height}`, backgroundColor: MAT }}
    >
      {/* The mat's grid, lined up with the print area. */}
      <svg aria-hidden="true" className="absolute inset-0 size-full" viewBox={viewBox}>
        <defs>
          <pattern id={`${id}g1`} width={cm} height={cm} x={box.x} y={box.y} patternUnits="userSpaceOnUse">
            <path d={`M${cm} 0V${cm}H0`} fill="none" stroke="#fff" strokeOpacity=".07" strokeWidth=".6" />
          </pattern>
          <pattern
            id={`${id}g5`}
            width={cm * 5}
            height={cm * 5}
            x={box.x}
            y={box.y}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M${cm * 5} 0V${cm * 5}H0`}
              fill="none"
              stroke="#fff"
              strokeOpacity=".14"
              strokeWidth=".8"
            />
          </pattern>
        </defs>
        <rect x={v.x} y={v.y} width={v.width} height={v.height} fill={`url(#${id}g1)`} />
        <rect x={v.x} y={v.y} width={v.width} height={v.height} fill={`url(#${id}g5)`} />
      </svg>
      <div
        aria-hidden="true"
        data-testid="studio-shirt"
        className="absolute inset-0 [&>svg]:size-full"
        // Our own constant drawing; only the checked colour varies (see garmentSvg).
        dangerouslySetInnerHTML={{ __html: garmentSvg(art, side, garmentHex, { id: `${id}s`, view: v }) }}
      />
      {/* Rulers: centimetres across and down the print area. */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full"
        viewBox={viewBox}
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <rect x={v.x} y={v.y} width={v.width} height={BAND} fill={BAND_FILL} />
        <rect x={v.x} y={v.y} width={BAND} height={v.height} fill={BAND_FILL} />
        {Array.from({ length: widthCm + 1 }, (_, n) => {
          const x = box.x + n * cm;
          return (
            <g key={`x${n}`}>
              <line x1={x} x2={x} y1={v.y + BAND} y2={v.y + BAND - tick(n)} stroke={TICK} strokeWidth=".6" />
              {n % 10 === 0 && (
                <text x={x + 1.5} y={v.y + 6.5} fontSize="6.5" fill={TICK} fillOpacity=".85">
                  {n}
                </text>
              )}
            </g>
          );
        })}
        {Array.from({ length: heightCm + 1 }, (_, n) => {
          const y = box.y + n * cm;
          return (
            <g key={`y${n}`}>
              <line x1={v.x + BAND} x2={v.x + BAND - tick(n)} y1={y} y2={y} stroke={TICK} strokeWidth=".6" />
              {n % 10 === 0 && (
                <text x={v.x + 1.5} y={y - 1.5} fontSize="6.5" fill={TICK} fillOpacity=".85">
                  {n}
                </text>
              )}
            </g>
          );
        })}
        <text x={v.x + 1.5} y={v.y + BAND - 2.5} fontSize="4.5" fill="#f4b831">
          cm
        </text>
      </svg>
      <div
        className="absolute"
        style={{
          left: pct((box.x - v.x) / v.width),
          top: pct((box.y - v.y) / v.height),
          width: pct(box.width / v.width),
          height: pct(height / v.height),
          outline: `2px dashed ${guide}`,
          outlineOffset: "3px",
        }}
      >
        {children}
      </div>
    </div>
  );
}
