/**
 * Lightweight fallback leaf (SVG + CSS, see .il-* in globals.css), used when 3D
 * is unavailable, too slow to start, or the visitor prefers reduced motion.
 */
export default function SvgLeaf() {
  return (
    <div className="il-float">
      <svg viewBox="0 0 200 260" className="il-leaf-svg h-[150px] w-auto sm:h-[180px]" fill="none" aria-hidden>
        <defs>
          <linearGradient id="il-left" x1="60" y1="60" x2="104" y2="170" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2F6F40" />
            <stop offset="1" stopColor="#173F22" />
          </linearGradient>
          <linearGradient id="il-right" x1="150" y1="70" x2="104" y2="170" gradientUnits="userSpaceOnUse">
            <stop stopColor="#4A8A59" />
            <stop offset="1" stopColor="#245C33" />
          </linearGradient>
        </defs>
        <g className="il-sway">
          <path
            className="il-draw il-stem"
            pathLength={1}
            d="M100 252C103 228 95 202 100 172"
            stroke="#1C4D2A"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <g className="il-grow">
            <path
              className="il-half-left"
              d="M100 172C58 156 40 100 66 68C80 50 98 40 112 34C102 80 98 130 100 172Z"
              fill="url(#il-left)"
            />
            <path
              className="il-half-right"
              d="M100 172C140 152 156 104 138 70C130 54 122 42 112 34C102 80 98 130 100 172Z"
              fill="url(#il-right)"
            />
            <path
              className="il-draw il-midrib"
              pathLength={1}
              d="M100 172C98 130 102 80 112 34"
              stroke="#F8F3E6"
              strokeOpacity="0.75"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <g stroke="#F8F3E6" strokeOpacity="0.45" strokeWidth="0.9" strokeLinecap="round">
              {[
                "M100 150C90 141 77 133 64 128",
                "M101 126C90 114 77 106 60 100",
                "M103 101C94 89 84 81 70 75",
                "M106 77C100 67 93 60 84 55",
                "M100 150C112 141 125 133 138 128",
                "M102 126C115 115 130 107 147 102",
                "M104 101C116 89 128 82 141 78",
                "M107 77C114 67 121 59 128 53",
              ].map((d, i) => (
                <path
                  key={d}
                  className="il-draw il-vein"
                  pathLength={1}
                  d={d}
                  style={{ animationDelay: `${0.75 + (i % 4) * 0.055 + (i >= 4 ? 0.15 : 0)}s` }}
                />
              ))}
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
