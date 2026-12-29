"use client";

import { useEffect, useRef } from "react";
import { useMotionOk } from "@/components/motion/use-motion-ok";

/*
 * A flatbed garment printer, seen from above, printing the ONE·PAC badge onto a blue T-shirt
 * (home page, under the hero). Drawn in code, not a video file: it is a few kilobytes, sharp
 * at every size, and it stops with reduced motion.
 *
 * One 11-second loop: a new shirt slides in on the bed, the gantry moves down the shirt while
 * the print head swings left and right, and the print appears line by line behind it; then
 * the finished shirt slides out. Without motion (and before the script runs) the finished
 * shirt is shown. The loop pauses while the scene is off screen.
 *
 * Like the garment drawings in studio/shirt-art.ts, these colours paint a scene, not the UI,
 * so they live here and not in the design tokens.
 */

const C = {
  table: "#e6dcc6",
  tableLine: "#d6c9ad",
  machine: "#1e2921",
  machineMid: "#2b3832",
  machineLight: "#4a5a52",
  steel: "#8d9b93",
  bed: "#34433c",
  shirt: "#22406b",
  shirtDark: "#183154",
  shirtInside: "#142847",
  screen: "#c9d7a3",
  screenDim: "#a7b781",
  carriage: "#dcd6c6",
  orange: "#df7443",
  cream: "#f5ead2",
  yellow: "#f4b831",
  red: "#c45235",
  redDark: "#9c3d26",
  leaf: "#7fa88a",
  badge: "#132a49",
  ledReady: "#6fbf73",
};

const LOOP = 11_000; // ms
const PARK = 128; // gantry y when parked under the housing
const TOP = 250; // first printed line
const BOTTOM = 482; // last printed line
const START = 0.12; // printing starts (share of the loop)
const END = 0.66; // and ends
const PASSES = 14; // print-head swings
const SWING = 118; // print-head reach either side of the middle
const HEAD_PARK = 250; // print head parked at the right
const BED_OUT = 440; // bed below the picture

const ty = (y: number) => `translateY(${y}px)`;
const tx = (x: number) => `translateX(${x}px)`;

function headFrames(): Keyframe[] {
  const frames: Keyframe[] = [
    { offset: 0, transform: tx(HEAD_PARK) },
    { offset: 0.09, transform: tx(HEAD_PARK), easing: "ease-in-out" },
    { offset: START, transform: tx(-SWING), easing: "ease-in-out" },
  ];
  for (let i = 1; i <= PASSES; i++) {
    frames.push({
      offset: START + ((END - START) * i) / PASSES,
      transform: tx(i % 2 ? SWING : -SWING),
      easing: "ease-in-out",
    });
  }
  frames.push({ offset: 0.72, transform: tx(HEAD_PARK) }, { offset: 1, transform: tx(HEAD_PARK) });
  return frames;
}

/** [data-part, keyframes, options] for each moving part. All share the loop length. */
const PARTS: [string, Keyframe[], KeyframeAnimationOptions?][] = [
  [
    "bed",
    [
      { offset: 0, transform: ty(BED_OUT), easing: "cubic-bezier(.2,.7,.2,1)" },
      { offset: 0.08, transform: ty(0) },
      { offset: 0.88, transform: ty(0), easing: "cubic-bezier(.6,0,.8,.3)" },
      { offset: 0.975, transform: ty(BED_OUT) },
      { offset: 1, transform: ty(BED_OUT) },
    ],
  ],
  [
    "gantry",
    [
      { offset: 0, transform: ty(PARK) },
      { offset: 0.09, transform: ty(PARK), easing: "ease-in-out" },
      { offset: START, transform: ty(TOP) },
      { offset: END, transform: ty(BOTTOM), easing: "ease-in-out" },
      { offset: 0.74, transform: ty(PARK) },
      { offset: 1, transform: ty(PARK) },
    ],
  ],
  ["head", headFrames()],
  [
    // Hides the not-yet-printed part; its top edge follows the gantry.
    "cover",
    [
      { offset: 0, transform: "scaleY(1)" },
      { offset: START, transform: "scaleY(1)" },
      { offset: END, transform: "scaleY(0)" },
      { offset: 0.975, transform: "scaleY(0)" },
      { offset: 0.98, transform: "scaleY(1)" },
      { offset: 1, transform: "scaleY(1)" },
    ],
  ],
  [
    "spray",
    [
      { offset: 0, opacity: 0 },
      { offset: START - 0.005, opacity: 0 },
      { offset: START, opacity: 1 },
      { offset: END, opacity: 1 },
      { offset: END + 0.005, opacity: 0 },
      { offset: 1, opacity: 0 },
    ],
  ],
  [
    "progress",
    [
      { offset: 0, transform: "scaleX(0)" },
      { offset: START, transform: "scaleX(0)" },
      { offset: END, transform: "scaleX(1)" },
      { offset: 0.975, transform: "scaleX(1)" },
      { offset: 0.98, transform: "scaleX(0)" },
      { offset: 1, transform: "scaleX(0)" },
    ],
  ],
  [
    "led",
    [
      { offset: 0, fill: C.ledReady },
      { offset: START - 0.005, fill: C.ledReady },
      { offset: START, fill: C.yellow },
      { offset: END, fill: C.yellow },
      { offset: END + 0.005, fill: C.ledReady },
      { offset: 1, fill: C.ledReady },
    ],
  ],
  // The ink mist under the head flickers (only seen while printing).
  [
    "mist",
    [{ opacity: 0.35 }, { opacity: 1 }],
    { duration: 180, direction: "alternate", easing: "steps(2)" },
  ],
];

// Sunburst behind the badge: 18 orange rays.
const CX = 400;
const CY = 360;
const RAYS = Array.from({ length: 18 }, (_, i) => {
  const point = (r: number, turn: number) => {
    const a = turn * Math.PI * 2 - Math.PI / 2;
    return `${(CX + r * Math.cos(a)).toFixed(1)},${(CY + r * Math.sin(a)).toFixed(1)}`;
  };
  const a0 = (i * 2) / 36;
  const a1 = (i * 2 + 1) / 36;
  return `${point(64, a0)} ${point(100, a0)} ${point(100, a1)} ${point(64, a1)}`;
});

const SHIRT =
  "M345 165 Q400 200 455 165 L520 178 L610 230 L585 300 L540 282 L540 540 L260 540 L260 282 L215 300 L190 230 L280 178 Z";

const display = { fontFamily: "var(--font-heading), var(--font-body), sans-serif", fontWeight: 700 };

export function PrintingScene({ label, className }: { label: string; className?: string }) {
  const motionOk = useMotionOk();
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!motionOk || !svg) return;
    const animations = PARTS.flatMap(([name, frames, options]) => {
      const el = svg.querySelector<SVGElement>(`[data-part="${name}"]`);
      if (!el) return [];
      const a = el.animate(frames, { duration: LOOP, iterations: Infinity, ...options });
      // Start where the still picture is (finished shirt), so nothing jumps: it slides out
      // and a new shirt comes in.
      if (!options?.duration) a.currentTime = LOOP * 0.8;
      a.pause();
      return [a];
    });
    const observer = new IntersectionObserver(
      ([entry]) => animations.forEach((a) => (entry?.isIntersecting ? a.play() : a.pause())),
      { threshold: 0.15 },
    );
    observer.observe(svg);
    return () => {
      observer.disconnect();
      animations.forEach((a) => a.cancel());
    };
  }, [motionOk]);

  return (
    <svg
      ref={ref}
      viewBox="0 0 800 560"
      role="img"
      aria-label={label}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <clipPath id="printing-shirt">
          <path d={SHIRT} />
        </clipPath>
        {/* Soft folds: darker at the sides of the shirt. */}
        <linearGradient id="printing-fold" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.28" />
          <stop offset="0.2" stopColor="#000" stopOpacity="0" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="0.8" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </linearGradient>
      </defs>

      {/* Work table */}
      <rect width="800" height="560" fill={C.table} />
      {[90, 210, 330, 450].map((y) => (
        <line key={y} x1="0" x2="800" y1={y} y2={y + 6} stroke={C.tableLine} strokeWidth="1" />
      ))}

      {/* Side rails */}
      {[48, 734].map((x) => (
        <g key={x}>
          <rect x={x} y="100" width="18" height="460" fill={C.machineLight} />
          <rect x={x + 3} y="100" width="3" height="460" fill={C.steel} />
        </g>
      ))}

      {/* Bed with the shirt */}
      <g data-part="bed">
        <rect x="150" y="150" width="500" height="410" rx="6" fill={C.bed} />
        <rect x="162" y="162" width="476" height="398" rx="3" fill="none" stroke={C.machineLight} />
        <path d={SHIRT} fill={C.shirt} />
        {/* Inside of the back, seen through the neck, with a label */}
        <path d="M345 165 Q400 150 455 165 Q400 200 345 165 Z" fill={C.shirtInside} />
        <rect x="392" y="163" width="16" height="6" fill={C.cream} opacity="0.8" />
        <path d="M345 165 Q400 200 455 165" fill="none" stroke={C.shirtDark} strokeWidth="7" />

        {/* The print */}
        <g opacity="0.96">
          {RAYS.map((points) => (
            <polygon key={points} points={points} fill={C.orange} />
          ))}
          <circle
            cx={CX}
            cy={CY}
            r="106"
            fill="none"
            stroke={C.cream}
            strokeWidth="2"
            strokeDasharray="5 7"
          />
          <circle cx={CX} cy={CY} r="60" fill={C.badge} stroke={C.cream} strokeWidth="3" />
          <text
            x={CX}
            y="340"
            textAnchor="middle"
            fill={C.yellow}
            fontSize="8"
            letterSpacing="2"
            style={display}
          >
            EST. 2018
          </text>
          <text
            x={CX}
            y="370"
            textAnchor="middle"
            fill={C.cream}
            fontSize="25"
            letterSpacing="-1"
            style={display}
          >
            ONE·PAC
          </text>
          <text
            x={CX}
            y="389"
            textAnchor="middle"
            fill={C.yellow}
            fontSize="8"
            letterSpacing="2"
            style={display}
          >
            ZÜRICH
          </text>
          {/* Leaves and flowers around the ribbon */}
          {[
            [296, 446, -35],
            [310, 432, -60],
            [504, 446, 35],
            [490, 432, 60],
          ].map(([x, y, r]) => (
            <ellipse
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              rx="13"
              ry="6"
              fill={C.leaf}
              transform={`rotate(${r} ${x} ${y})`}
            />
          ))}
          {[
            [288, 462, C.red],
            [512, 462, C.red],
            [300, 470, C.yellow],
            [500, 470, C.yellow],
          ].map(([x, y, fill]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill={fill as string} />
          ))}
          {/* Ribbon */}
          <polygon points="306,446 318,446 318,470 306,470 312,458" fill={C.redDark} />
          <polygon points="494,446 482,446 482,470 494,470 488,458" fill={C.redDark} />
          <rect x="316" y="440" width="168" height="26" fill={C.red} />
          <text
            x={CX}
            y="457"
            textAnchor="middle"
            fill={C.cream}
            fontSize="10.5"
            letterSpacing="1.6"
            style={display}
          >
            PRINT YOUR STORY
          </text>
        </g>

        {/* Not printed yet: shirt colour over the print, shrinking downwards with the gantry */}
        <rect
          data-part="cover"
          x="278"
          y={TOP}
          width="244"
          height={BOTTOM - TOP}
          fill={C.shirt}
          style={{ transformBox: "fill-box", transformOrigin: "50% 100%", transform: "scaleY(0)" }}
        />

        {/* Folds and seams over everything on the shirt */}
        <rect
          x="185"
          y="160"
          width="430"
          height="385"
          fill="url(#printing-fold)"
          clipPath="url(#printing-shirt)"
        />
        <g fill="none" stroke={C.shirtDark} strokeLinecap="round">
          <path d="M200 236 L222 296" strokeWidth="3" />
          <path d="M600 236 L578 296" strokeWidth="3" />
          <path d="M263 528 L537 528" strokeWidth="3" />
          <path d="M292 300 q10 60 -4 120" strokeWidth="2.5" opacity="0.6" />
          <path d="M512 320 q-8 50 6 110" strokeWidth="2.5" opacity="0.6" />
          <path d="M330 512 q70 -12 140 0" strokeWidth="2" opacity="0.5" />
        </g>
      </g>

      {/* Gantry with the print head */}
      <g data-part="gantry" style={{ transform: ty(PARK) }}>
        <rect x="40" y="-15" width="720" height="30" rx="4" fill={C.machineMid} />
        <rect x="40" y="-15" width="720" height="5" rx="2" fill={C.machineLight} />
        <rect x="70" y="-3" width="660" height="3" fill={C.steel} />
        <rect x="36" y="-21" width="40" height="42" rx="5" fill={C.machine} />
        <rect x="724" y="-21" width="40" height="42" rx="5" fill={C.machine} />
        <g data-part="head" style={{ transform: tx(HEAD_PARK) }}>
          <g data-part="spray" style={{ opacity: 0 }}>
            <g data-part="mist" fill={C.orange}>
              <circle cx="388" cy="38" r="2" />
              <circle cx="400" cy="42" r="2.5" fill={C.cream} />
              <circle cx="412" cy="37" r="2" fill={C.yellow} />
            </g>
          </g>
          <rect
            x="352"
            y="-30"
            width="96"
            height="60"
            rx="6"
            fill={C.carriage}
            stroke={C.machine}
            strokeWidth="2"
          />
          <rect x="360" y="-23" width="30" height="14" rx="2" fill={C.yellow} />
          <rect x="396" y="-23" width="44" height="14" rx="2" fill={C.machineLight} />
          <circle cx="372" cy="10" r="5" fill={C.machine} />
          <circle cx="428" cy="10" r="5" fill={C.machine} />
          <rect x="362" y="22" width="76" height="8" rx="1" fill={C.machine} />
        </g>
      </g>

      {/* Housing with the control panel */}
      <rect x="24" y="14" width="752" height="100" rx="16" fill={C.machine} />
      <rect x="24" y="14" width="752" height="12" rx="6" fill={C.machineMid} />
      <rect x="52" y="34" width="196" height="62" rx="8" fill={C.machineMid} />
      <rect x="62" y="42" width="122" height="46" rx="4" fill={C.screen} />
      <text x="72" y="60" fill={C.machine} fontSize="10" letterSpacing="1" style={display}>
        ONE·PAC
      </text>
      <rect x="72" y="70" width="102" height="8" rx="1" fill={C.screenDim} />
      <rect
        data-part="progress"
        x="72"
        y="70"
        width="102"
        height="8"
        rx="1"
        fill={C.machine}
        style={{ transformBox: "fill-box", transformOrigin: "0 50%", transform: "scaleX(1)" }}
      />
      <circle cx="206" cy="54" r="9" fill={C.red} />
      <circle cx="206" cy="79" r="7" fill="#0f1612" />
      <circle data-part="led" cx="232" cy="54" r="4" fill={C.ledReady} />
      <text x="400" y="72" textAnchor="middle" fill={C.cream} fontSize="18" letterSpacing="3" style={display}>
        ONE·PAC
      </text>
      <text x="400" y="90" textAnchor="middle" fill={C.steel} fontSize="8" letterSpacing="3" style={display}>
        DTG · ZÜRICH
      </text>
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1={560 + i * 15}
          x2={570 + i * 15}
          y1="40"
          y2="92"
          stroke={C.machineMid}
          strokeWidth="5"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
