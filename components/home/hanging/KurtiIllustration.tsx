"use client";

import { useId } from "react";
import {
  KURTI_CUT,
  KURTI_PALETTES,
  type EmbroideryStyle,
  type HemStyle,
  type KurtiVariant,
  type NeckStyle,
  type SleeveStyle,
} from "./kurtiData";

function neckHole(neck: NeckStyle): string {
  switch (neck) {
    case "round":
      return "M78 52C78 90 122 90 122 52C114 47 86 47 78 52Z";
    case "v":
      return "M76 51L100 108L124 51C112 46 88 46 76 51Z";
    case "boat":
      return "M62 60H138C133 76 67 76 62 60Z";
    case "keyhole":
      return "M80 52C80 84 120 84 120 52C112 47 88 47 80 52Z M100 86C94 86 90 94 90 100C90 108 94.5 114 100 114C105.5 114 110 108 110 100C110 94 106 86 100 86Z";
    case "mandarin":
      return "M84 38V72H116V38C110 34 90 34 84 38Z";
    case "square":
      return "M80 54V82H120V54Z";
    case "high":
      return "M88 42C88 66 112 66 112 42C107 39 93 39 88 42Z";
    case "scallop":
      return "M72 52C78 72 86 72 90 58C96 74 104 74 110 58C114 72 122 72 128 52C118 46 82 46 72 52Z";
  }
}

function silhouette(sleeve: SleeveStyle, hem: HemStyle, hemExtra = 0): string {
  const hemY = (hem === "aline" ? 486 : 478) + hemExtra;
  const hemIn = hem === "aline" ? 32 : 46;
  const hemOut = hem === "aline" ? 168 : 154;

  if (sleeve === "bell") {
    return `M50 56C38 78 18 108 12 148C8 176 28 186 52 168L58 122L54 310C50 380 40 440 ${hemIn} ${hemY}C76 502 124 502 ${hemOut} ${hemY}C160 440 150 380 146 310L142 122L148 168C172 186 192 176 188 148C182 108 162 78 150 56C136 48 64 48 50 56Z`;
  }
  if (sleeve === "full") {
    return `M50 56C42 80 28 120 22 168C18 210 36 218 50 198L56 128L54 312C51 378 46 438 ${hemIn + 6} ${hemY}C76 500 124 500 ${hemOut - 6} ${hemY}C154 438 149 378 146 312L144 128L150 198C164 218 182 210 178 168C172 120 158 80 150 56C136 48 64 48 50 56Z`;
  }
  return `M50 56C40 74 24 102 16 138C12 162 30 170 48 156L56 120L53 308C50 372 42 434 ${hemIn} ${hemY}C76 502 124 502 ${hemOut} ${hemY}C158 434 150 372 147 308L144 120L152 156C170 170 188 162 184 138C176 102 160 74 150 56C136 48 64 48 50 56Z`;
}

function Embroidery({
  kind,
  uid,
  stitch,
}: {
  kind: EmbroideryStyle;
  uid: string;
  stitch: string;
}) {
  if (kind === "yokeGold") {
    return (
      <g fill="none" stroke={stitch} strokeLinecap="round">
        <path d="M68 96C84 118 116 118 132 96" strokeWidth="1.2" opacity="0.85" />
        <path d="M74 104C88 122 112 122 126 104" strokeWidth="0.7" opacity="0.55" />
        {Array.from({ length: 9 }).map((_, i) => {
          const x = 72 + i * 7;
          return <circle key={i} cx={x} cy={92 + (i % 2) * 4} r="1.1" fill={stitch} stroke="none" opacity="0.8" />;
        })}
      </g>
    );
  }
  if (kind === "chikankari") {
    return (
      <g fill={stitch} opacity="0.45">
        {Array.from({ length: 7 }).map((_, row) =>
          Array.from({ length: 5 }).map((__, col) => (
            <circle
              key={`${row}-${col}`}
              cx={84 + col * 8 + (row % 2) * 4}
              cy={130 + row * 28}
              r={row % 2 === 0 ? 1.2 : 0.8}
            />
          ))
        )}
      </g>
    );
  }
  if (kind === "floralHem") {
    return (
      <g fill="none" stroke={stitch} strokeWidth="0.9" opacity="0.75">
        {Array.from({ length: 6 }).map((_, i) => {
          const x = 55 + i * 16;
          return (
            <path
              key={i}
              d={`M${x} 452C${x + 4} 442 ${x + 10} 442 ${x + 8} 454C${x + 14} 448 ${x + 12} 458 ${x} 456Z`}
            />
          );
        })}
      </g>
    );
  }
  if (kind === "frontPanel") {
    return (
      <g>
        <path d="M88 118V430H112V118Z" fill={`url(#${uid}-panel)`} opacity="0.55" />
        <path
          d="M92 130C98 150 102 150 108 130M92 170C98 190 102 190 108 170M92 220C98 240 102 240 108 220M92 280C98 300 102 300 108 280M92 340C98 360 102 360 108 340"
          fill="none"
          stroke={stitch}
          strokeWidth="0.8"
          opacity="0.8"
        />
      </g>
    );
  }
  if (kind === "geometric") {
    return (
      <g fill="none" stroke={stitch} strokeWidth="0.85" opacity="0.7">
        <path d="M88 100H112V124H88Z" />
        <path d="M92 104L100 118L108 104" />
        <path d="M80 128H120" />
        <path d="M84 136H116" />
      </g>
    );
  }
  if (kind === "leaves") {
    return (
      <g fill="none" stroke={stitch} strokeWidth="0.9" opacity="0.75">
        <path d="M100 96C90 112 86 128 100 140C114 128 110 112 100 96Z" />
        <path d="M70 108C64 120 68 128 78 124" />
        <path d="M130 108C136 120 132 128 122 124" />
        <path d="M58 448C70 436 86 440 90 452" />
        <path d="M142 448C130 436 114 440 110 452" />
      </g>
    );
  }
  if (kind === "gota") {
    return (
      <g fill="none" stroke={stitch} strokeLinecap="round">
        <path d="M90 70H110" strokeWidth="2.4" opacity="0.9" />
        <path d="M86 76H114" strokeWidth="0.8" opacity="0.6" />
        <path d="M48 468H152" strokeWidth="1.6" opacity="0.85" />
        <path d="M52 474H148" strokeWidth="0.7" opacity="0.5" />
      </g>
    );
  }
  return (
    <g fill={stitch}>
      {Array.from({ length: 7 }).map((_, i) => (
        <circle key={i} cx={79 + i * 7} cy={78} r="1.35" opacity="0.85" />
      ))}
      <path
        d="M74 86C86 98 114 98 126 86"
        fill="none"
        stroke={stitch}
        strokeWidth="0.8"
        opacity="0.7"
      />
    </g>
  );
}

export default function KurtiIllustration({
  variant,
  title,
  hemExtra = 0,
}: {
  variant: KurtiVariant;
  title: string;
  hemExtra?: number;
}) {
  const uid = useId().replace(/:/g, "");
  const palette = KURTI_PALETTES[variant];
  const cut = KURTI_CUT[variant];
  const body = silhouette(cut.sleeve, cut.hem, hemExtra);
  const hole = neckHole(cut.neck);

  return (
    <svg
      viewBox="0 0 200 530"
      className="h-auto w-full overflow-visible"
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8CFA8" />
          <stop offset="42%" stopColor="#C49A64" />
          <stop offset="100%" stopColor="#8A5A32" />
        </linearGradient>
        <linearGradient id={`${uid}-woodEdge`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6E4220" />
          <stop offset="50%" stopColor="#D7B07A" />
          <stop offset="100%" stopColor="#6E4220" />
        </linearGradient>
        <linearGradient id={`${uid}-hook`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EEE8E0" />
          <stop offset="45%" stopColor="#A8A29A" />
          <stop offset="100%" stopColor="#5C5852" />
        </linearGradient>
        <linearGradient id={`${uid}-cloth`} x1="0.18" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor={palette.sheen} />
          <stop offset="22%" stopColor={palette.base} />
          <stop offset="55%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.dark} />
        </linearGradient>
        <linearGradient id={`${uid}-fold`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={palette.deep} stopOpacity="0.35" />
          <stop offset="50%" stopColor={palette.deep} stopOpacity="0" />
          <stop offset="100%" stopColor={palette.deep} stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={`${uid}-panel`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.stitch} stopOpacity="0.35" />
          <stop offset="100%" stopColor={palette.stitch} stopOpacity="0.08" />
        </linearGradient>
        <radialGradient id={`${uid}-shadow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1A1416" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#1A1416" stopOpacity="0" />
        </radialGradient>
        <filter id={`${uid}-soft`} x="-20%" y="-8%" width="140%" height="120%">
          <feDropShadow dx="0" dy="10" stdDeviation="6" floodColor="#1A1416" floodOpacity="0.16" />
        </filter>
        <filter id={`${uid}-fabric`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
          <feColorMatrix
            in="n"
            type="matrix"
            values="0 0 0 0 0.55  0 0 0 0 0.48  0 0 0 0 0.4  0 0 0 0.14 0"
          />
        </filter>
        <clipPath id={`${uid}-clip`}>
          <path d={`${body} ${hole}`} fillRule="evenodd" />
        </clipPath>
      </defs>

      <ellipse cx="100" cy="518" rx="46" ry="7" fill={`url(#${uid}-shadow)`} />

      <g filter={`url(#${uid}-soft)`}>
        <path d={`${body} ${hole}`} fill={`url(#${uid}-cloth)`} fillRule="evenodd" />
        <path d={`${body} ${hole}`} fill={`url(#${uid}-fold)`} fillRule="evenodd" opacity="0.55" />
        <rect
          x="0"
          y="40"
          width="200"
          height="490"
          clipPath={`url(#${uid}-clip)`}
          filter={`url(#${uid}-fabric)`}
          opacity="0.28"
        />

        <path
          d="M72 118C78 210 70 330 64 455"
          fill="none"
          stroke={palette.deep}
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.12"
        />
        <path
          d="M128 118C122 210 130 330 136 455"
          fill="none"
          stroke={palette.sheen}
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.16"
        />
        <path
          d="M100 120C96 250 102 360 100 470"
          fill="none"
          stroke={palette.deep}
          strokeWidth="10"
          strokeLinecap="round"
          opacity="0.08"
        />

        <path
          d={
            cut.hem === "aline"
              ? `M34 ${484 + hemExtra}C76 ${498 + hemExtra} 124 ${498 + hemExtra} 166 ${484 + hemExtra}`
              : `M48 ${476 + hemExtra}C76 ${486 + hemExtra} 124 ${486 + hemExtra} 152 ${476 + hemExtra}`
          }
          fill="none"
          stroke={palette.deep}
          strokeWidth="3"
          opacity="0.28"
        />

        <Embroidery kind={cut.embroidery} uid={uid} stitch={palette.stitch} />

        {cut.neck === "mandarin" && (
          <path
            d="M84 38H116C118 44 118 52 116 58H84C82 52 82 44 84 38Z"
            fill={palette.dark}
            opacity="0.55"
          />
        )}
      </g>

      <path
        d="M100 8C100-2 118-2 120 10C121 18 114 20 108 22"
        fill="none"
        stroke={`url(#${uid}-hook)`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <line
        x1="100"
        y1="22"
        x2="100"
        y2="40"
        stroke={`url(#${uid}-hook)`}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M28 48C36 38 164 38 172 48L158 58C100 48 42 58 42 58Z"
        fill={`url(#${uid}-wood)`}
      />
      <path
        d="M34 49C100 42 166 49 166 49"
        fill="none"
        stroke="#F4E2C4"
        strokeWidth="1.1"
        opacity="0.55"
      />
      <path
        d="M42 56C100 48 158 56 158 56"
        fill="none"
        stroke={`url(#${uid}-woodEdge)`}
        strokeWidth="1.4"
        opacity="0.5"
      />
    </svg>
  );
}
