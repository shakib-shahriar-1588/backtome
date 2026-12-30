import { useId } from "react";

export default function Logo({ height = 40, className = "" }) {
  const uid = useId().replace(/:/g, "");
  const pinId = `pin-${uid}`;
  const meId = `me-${uid}`;
  const swooshId = `swoosh-${uid}`;

  return (
    <svg
      viewBox="0 0 340 108"
      height={height}
      className={`backtome-logo ${className}`}
      role="img"
      aria-label="BackToMe"
      style={{ display: "block", width: "auto", overflow: "visible" }}
    >
      <defs>
        <linearGradient id={pinId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6a4cff" />
          <stop offset="52%" stopColor="#b33dc9" />
          <stop offset="100%" stopColor="#f43f8e" />
        </linearGradient>
        <linearGradient id={meId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#b53cc9" />
          <stop offset="100%" stopColor="#f43f8e" />
        </linearGradient>
        <linearGradient id={swooshId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#7434e8" />
          <stop offset="50%" stopColor="#b33dc9" />
          <stop offset="100%" stopColor="#f43f8e" />
        </linearGradient>
      </defs>

      {/* "BackT" */}
      <text
        x="4"
        y="66"
        fontSize="56"
        fontWeight="800"
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        letterSpacing="-1.8"
        className="logo-text-back"
      >
        BackT
      </text>

      {/* Map pin replacing "o" */}
      <path
        d="M162 14 C144 14 132 27 132 45 C132 66 162 86 162 86 C162 86 192 66 192 45 C192 27 180 14 162 14 Z M162 36 A9 9 0 1 1 162 54 A9 9 0 1 1 162 36 Z"
        fill={`url(#${pinId})`}
        fillRule="evenodd"
      />

      {/* "Me" */}
      <text
        x="198"
        y="66"
        fontSize="56"
        fontWeight="800"
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        letterSpacing="-1.8"
        fill={`url(#${meId})`}
      >
        Me
      </text>

      {/* Curved return arrow underneath */}
      <path
        d="M318 81 C256 100 136 100 54 84"
        fill="none"
        stroke={`url(#${swooshId})`}
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <path d="M34 77 L56 84 L40 97 Z" fill="#7434e8" />
    </svg>
  );
}