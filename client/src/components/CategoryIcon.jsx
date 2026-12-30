export default function CategoryIcon({ category = "", type = "lost", size = 64 }) {
  const stroke = type === "lost" ? "var(--lost-accent, #f45d9d)" : "var(--found-accent, #8e9bff)";
  const c = (category || "").toLowerCase();

  const p = {
    width: size,
    height: size,
    viewBox: "0 0 64 64",
    fill: "none",
    stroke,
    strokeWidth: 3.2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  if (c.includes("wallet") || c.includes("bag")) {
    return (
      <svg {...p}>
        <rect x="10" y="18" width="44" height="30" rx="5" />
        <path d="M10 27h44" />
        <path d="M44 33h10v9H44a4.5 4.5 0 0 1 0-9Z" />
      </svg>
    );
  }
  if (c.includes("phone") || c.includes("electronic")) {
    return (
      <svg {...p}>
        <rect x="19" y="8" width="26" height="48" rx="6" />
        <path d="M28 48h8" />
      </svg>
    );
  }
  if (c.includes("key")) {
    return (
      <svg {...p}>
        <circle cx="21" cy="32" r="10" />
        <path d="M31 32h23M44 32v6M50 32v5" />
      </svg>
    );
  }
  if (c.includes("id") || c.includes("document")) {
    return (
      <svg {...p}>
        <rect x="8" y="14" width="48" height="36" rx="5" />
        <circle cx="22" cy="28" r="5" />
        <path d="M14 42c2-4 6-5 8-5s6 1 8 5M36 25h12M36 34h12" />
      </svg>
    );
  }
  if (c.includes("glass")) {
    return (
      <svg {...p}>
        <circle cx="19" cy="32" r="10" />
        <circle cx="45" cy="32" r="10" />
        <path d="M29 32h6M9 30l4-3M55 30l-4-3" />
      </svg>
    );
  }
  if (c.includes("pet")) {
    return (
      <svg {...p}>
        <circle cx="32" cy="38" r="10" />
        <circle cx="20" cy="24" r="4" />
        <circle cx="44" cy="24" r="4" />
        <circle cx="27" cy="18" r="4" />
        <circle cx="37" cy="18" r="4" />
      </svg>
    );
  }
  if (c.includes("jewel") || c.includes("watch")) {
    return (
      <svg {...p}>
        <circle cx="32" cy="32" r="13" />
        <path d="M32 24v8l5 3M25 13h14M25 51h14" />
      </svg>
    );
  }
  return (
    <svg {...p}>
      <rect x="10" y="16" width="44" height="32" rx="5" />
      <path d="M20 27h24M20 36h14" />
    </svg>
  );
}