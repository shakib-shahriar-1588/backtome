import { useId } from "react";

export default function Logo({ height = 40, className = "" }) {
  const uid = useId().replace(/:/g, "");
  const pinId = `pin-${uid}`;
  const meId = `me-${uid}`;
  const arrowId = `arrow-${uid}`;

  return (
    <svg
      viewBox="0 0 300 104"
      height={height}
      className={`backtome-logo ${className}`}
      role="img"
      aria-label="BackToMe"
      style={{ display: "block", width: "auto", overflow: "visible" }}
    >
      <defs>
        {/* Pin gradient: violet -> magenta -> pink */}
        <linearGradient id={pinId} x1="152" y1="14" x2="190" y2="65" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6d4aff" />
          <stop offset="50%" stopColor="#b23cc9" />
          <stop offset="100%" stopColor="#f43f87" />
        </linearGradient>

        {/* "Me" gradient */}
        <linearGradient id={meId} x1="196" y1="30" x2="264" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b13ccb" />
          <stop offset="55%" stopColor="#e83e8f" />
          <stop offset="100%" stopColor="#f83f86" />
        </linearGradient>

        {/* Bottom curved arrow gradient */}
        <linearGradient id={arrowId} x1="44" y1="80" x2="272" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7b42f6" />
          <stop offset="48%" stopColor="#ba3bc6" />
          <stop offset="100%" stopColor="#f83f86" />
        </linearGradient>
      </defs>

      {/* "BackT" — constrained width so it never overlaps the pin */}
      <text
        x="4"
        y="64"
        fontSize="50"
        fontWeight="800"
        fontFamily="'Plus Jakarta Sans', 'Poppins', system-ui, sans-serif"
        textLength="140"
        lengthAdjust="spacingAndGlyphs"
        className="logo-text-back"
      >
        BackT
      </text>

      {/* Map pin replacing "o" */}
      <path
        d="M 170 13
           C 180.5 13 189 21.5 189 32
           C 189 45 177 57 171.5 64.5
           C 170.8 65.4 169.2 65.4 168.5 64.5
           C 163 57 151 45 151 32
           C 151 21.5 159.5 13 170 13 Z
           M 170 23.8
           A 8.2 8.2 0 1 0 170 40.2
           A 8.2 8.2 0 1 0 170 23.8 Z"
        fill={`url(#${pinId})`}
        fillRule="evenodd"
      />

      {/* "Me" — constrained width */}
      <text
        x="196"
        y="64"
        fontSize="50"
        fontWeight="800"
        fontFamily="'Plus Jakarta Sans', 'Poppins', system-ui, sans-serif"
        textLength="68"
        lengthAdjust="spacingAndGlyphs"
        fill={`url(#${meId})`}
      >
        Me
      </text>

      {/* Curved return arrow underneath */}
      <path
        d="M 270 80 C 224 94 130 95 66 83"
        fill="none"
        stroke={`url(#${arrowId})`}
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      {/* Arrowhead pointing up-left */}
      <path
        d="M 42 75 L 69 70 L 65 89 Z"
        fill="#7b42f6"
        stroke="#7b42f6"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}