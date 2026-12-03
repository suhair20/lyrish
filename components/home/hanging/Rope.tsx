"use client";

import { useId } from "react";

/** How far the rope dips at the middle of a stage this wide. */
export const ropeSag = (width: number) => Math.min(width * 0.055, 72);

/**
 * Height of the rope at `x` px from the stage centre. The rope is a parabola
 * (close enough to a real catenary) tied at both edges of the stage.
 */
export function ropeY(x: number, width: number, top: number, sag: number) {
  const t = (2 * x) / Math.max(1, width);
  return top + sag * (1 - t * t);
}

/** A twisted jute clothesline, sagging under its own weight. */
export default function Rope({ width, top, sag }: { width: number; top: number; sag: number }) {
  const uid = useId().replace(/:/g, "");
  const over = 24; // run past both edges so the ends are never seen
  const x0 = -over;
  const x1 = width + over;
  const yEnd = ropeY(x1 - width / 2, width, top, sag);
  // A quadratic curve whose control point sits at twice the sag traces the parabola exactly.
  const ctrlY = 2 * (top + sag) - yEnd;
  const d = `M${x0} ${yEnd} Q${width / 2} ${ctrlY} ${x1} ${yEnd}`;
  const height = top + sag + 24;

  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 z-0 overflow-visible"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <defs>
        <filter id={`${uid}-soft`} x="-5%" y="-200%" width="110%" height="500%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
      </defs>
      {/* Shadow falling on the backdrop */}
      <path
        d={d}
        transform="translate(0 7)"
        fill="none"
        stroke="rgba(70,45,25,0.16)"
        strokeWidth="3.4"
        filter={`url(#${uid}-soft)`}
      />
      {/* Core */}
      <path d={d} fill="none" stroke="#6E5236" strokeWidth="3.6" strokeLinecap="round" />
      {/* Twisted strands */}
      <path
        d={d}
        fill="none"
        stroke="#B8946A"
        strokeWidth="3.6"
        strokeDasharray="2.2 2.6"
        strokeLinecap="butt"
      />
      <path
        d={d}
        transform="translate(0 -0.9)"
        fill="none"
        stroke="#E2C9A2"
        strokeWidth="1.1"
        strokeDasharray="1.4 3.4"
        strokeDashoffset="1"
        opacity="0.75"
      />
      {/* Stray fibres along the underside */}
      <path
        d={d}
        transform="translate(0 1.4)"
        fill="none"
        stroke="#5A4028"
        strokeWidth="0.7"
        strokeDasharray="0.6 9 0.4 14"
        opacity="0.6"
      />
    </svg>
  );
}
