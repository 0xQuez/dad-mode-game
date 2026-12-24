import type { ArchetypeId } from "../engine/grid/index.ts";

export function DishIcon({
  archetype,
  variantId = "cobalt",
  size = 44,
}: {
  archetype: ArchetypeId;
  variantId?: string;
  size?: number;
}) {
  if (archetype === "smallPlate" || archetype === "dinnerPlate") {
    const rim = variantId === "cobalt" ? "#2b62d9" : "#22a69e";
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="34" cy="37" rx="22" ry="19" fill="rgba(15,58,56,0.16)" />
        <circle cx="32" cy="32" r="23" fill="#fcfaf4" stroke="#d5dde2" strokeWidth="2" />
        <circle cx="32" cy="32" r="18.5" fill="none" stroke={rim} strokeWidth="3.5" />
        <circle cx="32" cy="32" r="13" fill="#f6f1e6" />
        <path d="M22 22c3-3 8-4 13-3" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
      </svg>
    );
  }

  if (archetype === "saucepan") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="31" cy="40" rx="20" ry="13" fill="rgba(15,58,56,0.18)" />
        <rect x="44" y="34" width="16" height="6" rx="3" transform="rotate(28 44 34)" fill="#4c382f" />
        <path d="M12 24h36v14c0 6-8 10-18 10s-18-4-18-10V24z" fill="#b7c6d3" stroke="#7d8f9d" strokeWidth="1.5" />
        <ellipse cx="30" cy="24" rx="18" ry="8.5" fill="#e6eef4" stroke="#8b9dac" strokeWidth="1.5" />
        <ellipse cx="30" cy="24" rx="14" ry="6" fill="#9fb1c0" />
        <path d="M19 21c3-2 8-3 14-2.5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
      </svg>
    );
  }

  if (archetype === "bowl") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="32" cy="43" rx="18" ry="7" fill="rgba(15,58,56,0.16)" />
        <path d="M12 28c0 11 9 17 20 17s20-6 20-17H12z" fill="#f7e8cb" stroke="#d5be96" strokeWidth="1.6" />
        <ellipse cx="32" cy="28" rx="20" ry="7.5" fill="#fff6e6" stroke="#dec9a4" strokeWidth="1.5" />
        <ellipse cx="32" cy="28.5" rx="14" ry="4.5" fill="#f1dec0" />
      </svg>
    );
  }

  if (archetype === "utensil") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <g transform="rotate(-38 32 32)">
          <rect x="28" y="34" width="8" height="24" rx="4" fill="#473329" />
          <rect x="30" y="25" width="4" height="11" rx="1.5" fill="#70584d" />
          <rect x="21" y="8" width="22" height="19" rx="4" fill="#f6b93b" stroke="#cf8e16" strokeWidth="1.6" />
          <line x1="27" y1="13" x2="27" y2="22" stroke="#d4931b" strokeWidth="2" strokeLinecap="round" />
          <line x1="32" y1="13" x2="32" y2="22" stroke="#d4931b" strokeWidth="2" strokeLinecap="round" />
          <line x1="37" y1="13" x2="37" y2="22" stroke="#d4931b" strokeWidth="2" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="14" y="14" width="36" height="36" rx="10" fill="#d9edf0" stroke="#7fb8be" strokeWidth="2.5" />
    </svg>
  );
}
