// Hand-drawn accents for the landing page — the "chalk and marker" layer that
// sits on top of AcadEase's flat tiles. All strokes use currentColor.

export function Squiggle({ className = "", ...rest }) {
  // Marker underline, stretched to its container's width.
  return (
    <svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true" className={className} {...rest}>
      <path
        d="M2 9 C 22 2, 38 13, 60 7 S 98 2, 118 8 S 160 12, 198 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        pathLength="1"
        className="landing-draw"
      />
    </svg>
  );
}

export function CurlArrow({ className = "" }) {
  return (
    <svg viewBox="0 0 120 70" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M108 8 C 70 -2, 36 8, 46 28 C 56 46, 86 34, 72 20 C 62 10, 30 30, 14 52" pathLength="1" className="landing-draw" />
      <path d="M14 52 L 30 50 M14 52 L 18 36" />
    </svg>
  );
}

export function Dashes({ className = "" }) {
  return (
    <svg viewBox="0 0 70 70" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">
      <path d="M8 40 L 22 34" />
      <path d="M26 20 L 36 8" />
      <path d="M46 14 L 50 2" />
    </svg>
  );
}

export function Sparkle({ className = "" }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className} fill="currentColor">
      <path d="M24 0 C 26 14, 34 22, 48 24 C 34 26, 26 34, 24 48 C 22 34, 14 26, 0 24 C 14 22, 22 14, 24 0 Z" />
    </svg>
  );
}

export function Asterisk({ className = "" }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
      <path d="M20 4 V36 M6 12 L34 28 M34 12 L6 28" />
    </svg>
  );
}

export function Spiral({ className = "" }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M32 33 C33 31 36 32 36 35 C36 39 30 41 27 37 C23 32 27 25 34 25 C42 25 46 33 43 40 C39 49 26 51 19 44 C11 36 13 23 23 17 C33 11 47 15 52 26 C55 34 52 44 45 50" />
    </svg>
  );
}

export function Target({ className = "" }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
      <circle cx="30" cy="34" r="24" />
      <circle cx="30" cy="34" r="15" />
      <circle cx="30" cy="34" r="6" />
      <path d="M32 32 L 58 6 M50 4 L 58 6 L 60 14" />
    </svg>
  );
}

export function Globe({ className = "" }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
      <circle cx="32" cy="32" r="26" />
      <ellipse cx="32" cy="32" rx="11" ry="26" />
      <path d="M6 32 H58 M10 18 H54 M10 46 H54" />
    </svg>
  );
}

/**
 * Chalk-line pattern for the coloured tiles — documents, stamps, magnifier,
 * shield, QR, pen. Drawn in white at low opacity, like the reference's
 * classroom doodles on its teal tiles.
 */
export function ChalkPattern({ className = "" }) {
  return (
    <svg viewBox="0 0 320 240" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      {/* document + lines */}
      <g transform="translate(14 14) rotate(-8 30 38)">
        <path d="M6 4 H46 L62 20 V74 H6 Z" />
        <path d="M46 4 V20 H62" />
        <path d="M16 36 H50 M16 46 H50 M16 56 H38" />
      </g>
      {/* magnifier */}
      <g transform="translate(120 10)">
        <circle cx="26" cy="26" r="18" />
        <path d="M40 40 L58 58" strokeWidth="4" />
        <path d="M18 24 q6 -8 14 -2" />
      </g>
      {/* shield + tick */}
      <g transform="translate(226 14) rotate(7 30 34)">
        <path d="M30 2 L56 12 V34 C56 50 44 60 30 66 C16 60 4 50 4 34 V12 Z" />
        <path d="M18 34 L27 43 L44 24" />
      </g>
      {/* QR */}
      <g transform="translate(20 118)">
        <rect x="2" y="2" width="22" height="22" rx="3" />
        <rect x="42" y="2" width="22" height="22" rx="3" />
        <rect x="2" y="42" width="22" height="22" rx="3" />
        <rect x="9" y="9" width="8" height="8" />
        <rect x="49" y="9" width="8" height="8" />
        <rect x="9" y="49" width="8" height="8" />
        <path d="M44 44 H52 M60 44 V56 M44 58 H54 M52 50 V56" />
      </g>
      {/* stamp */}
      <g transform="translate(112 126) rotate(-6 30 30)">
        <path d="M18 4 H42 V22 C42 28 36 28 36 34 H24 C24 28 18 28 18 22 Z" />
        <path d="M8 34 H52 V44 H8 Z" />
        <path d="M4 52 H56" />
      </g>
      {/* pen */}
      <g transform="translate(212 118) rotate(18 30 30)">
        <path d="M10 56 L16 40 L44 8 L52 16 L24 48 Z" />
        <path d="M16 40 L24 48 M38 14 L46 22" />
      </g>
      {/* fingerprint-ish hash */}
      <g transform="translate(270 150)">
        <path d="M6 30 C6 12 38 12 38 30 M12 34 C12 22 32 22 32 34 M18 38 C18 32 26 32 26 38" />
      </g>
      <path d="M96 100 l6 6 m0 -6 l-6 6" />
      <path d="M200 100 c4 -6 10 -6 14 0" />
      <circle cx="300" cy="96" r="4" />
      <circle cx="104" cy="214" r="4" />
      <path d="M188 210 l8 -8 8 8 8 -8" />
    </svg>
  );
}
