"use client";

import { useId, type ReactNode } from "react";
import { mostReadable } from "@/lib/color";
import type { Side } from "@/lib/studio/geometry";
import { PRINT_BOX, STAGE_VIEW, shirtSvg } from "./shirt-art";

const pct = (n: number) => `${n * 100}%`;

/**
 * The studio's editing stage, like dinschrift.ch's designer: a flat shirt in the chosen colour
 * with the dashed print area on its chest. The editor canvas (children) fills the print area, so
 * customers edit right on the shirt. The drawing is decoration; the editor carries the labels.
 */
export function ShirtStage({
  side,
  garmentHex,
  aspect,
  children,
}: {
  side: Side;
  garmentHex: string;
  /** Width / height of the print area. */
  aspect: number;
  children: ReactNode;
}) {
  const id = useId();
  const v = STAGE_VIEW;
  const box = PRINT_BOX[side];
  const height = box.width / aspect;
  const guide = mostReadable(garmentHex, ["#1e2921", "#ffffff"]) === "#1e2921" ? "#1e292173" : "#ffffffa6";
  return (
    <div
      className="rounded-card bg-surface-muted relative w-full overflow-hidden"
      style={{ aspectRatio: `${v.width} / ${v.height}` }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 [&>svg]:size-full"
        // Our own constant drawing; only the checked colour varies (see shirtSvg).
        dangerouslySetInnerHTML={{ __html: shirtSvg(side, garmentHex, { id, view: v }) }}
      />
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
