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
    const isDinner = archetype === "dinnerPlate";
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="34" cy="37" rx={isDinner ? 24 : 21} ry={isDinner ? 21 : 18} fill="rgba(15,58,56,0.16)" />
        <circle cx="32" cy="32" r={isDinner ? 25 : 22} fill="#fcfaf4" stroke="#d5dde2" strokeWidth="2" />
        <circle cx="32" cy="32" r={isDinner ? 20.5 : 17.5} fill="none" stroke={rim} strokeWidth={isDinner ? 4 : 3.4} />
        <circle cx="32" cy="32" r={isDinner ? 14.5 : 12.5} fill="#f6f1e6" />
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

  if (archetype === "skillet") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="29" cy="39" rx="21" ry="13" fill="rgba(15,58,56,0.22)" />
        <rect x="42" y="34" width="19" height="6.5" rx="3.2" transform="rotate(24 42 34)" fill="#2d3238" stroke="#181c20" strokeWidth="1.2" />
        <circle cx="56" cy="42.5" r="1.4" fill="#a9b4bd" />
        <path d="M8 29h38v7c0 6-8.5 10-19 10S8 42 8 36v-7z" fill="#3a4048" stroke="#22262b" strokeWidth="1.6" />
        <ellipse cx="27" cy="29" rx="19" ry="9.5" fill="#525a64" stroke="#24282e" strokeWidth="1.6" />
        <ellipse cx="27" cy="29" rx="15" ry="7" fill="#32373e" />
        <path d="M16 26c3-2 8-3 14-2.5" stroke="#8b95a1" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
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

  if (archetype === "ramekin") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="32" cy="44" rx="14" ry="6" fill="rgba(15,58,56,0.16)" />
        <path d="M17 27h30l-2.5 14c-1 3.5-5.5 5.5-12.5 5.5S20.5 44.5 19.5 41L17 27z" fill="#faf0dc" stroke="#d2bc96" strokeWidth="1.6" />
        <line x1="23" y1="30" x2="24" y2="41" stroke="#e4d2b2" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="32" y1="31" x2="32" y2="42" stroke="#e4d2b2" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="41" y1="30" x2="40" y2="41" stroke="#e4d2b2" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="32" cy="27" rx="15" ry="5.5" fill="#fff9ee" stroke="#d8c39f" strokeWidth="1.5" />
        <ellipse cx="32" cy="27.2" rx="11" ry="3.4" fill="#efe0c4" />
      </svg>
    );
  }

  if (archetype === "mug") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="30" cy="48" rx="15" ry="6" fill="rgba(15,58,56,0.18)" />
        <path d="M43 24h5c4.5 0 7.5 3 7.5 7.5S52.5 39 48 39h-5" stroke="#d8961a" strokeWidth="5.2" strokeLinecap="round" />
        <path d="M43 24h5c4.5 0 7.5 3 7.5 7.5S52.5 39 48 39h-5" stroke="#f6b93b" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M15 20h28v22c0 4.5-6 7.5-14 7.5S15 46.5 15 42V20z" fill="#f6b93b" stroke="#cc8a14" strokeWidth="1.6" />
        <ellipse cx="29" cy="20" rx="14" ry="5.2" fill="#ffe29c" stroke="#d4931a" strokeWidth="1.5" />
        <ellipse cx="29" cy="20.2" rx="10.2" ry="3.2" fill="#fff6e0" />
        <path d="M20 26v14" stroke="#ffe5a3" strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
      </svg>
    );
  }

  if (archetype === "tallGlass") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="32" cy="52" rx="13" ry="5" fill="rgba(15,58,56,0.16)" />
        <path d="M19 14h26l-3.2 35c-.4 3-4.6 4.8-9.8 4.8s-9.4-1.8-9.8-4.8L19 14z" fill="rgba(174, 228, 240, 0.72)" stroke="#6eb4c4" strokeWidth="1.8" />
        <ellipse cx="32" cy="14" rx="13" ry="4.5" fill="rgba(226, 248, 253, 0.88)" stroke="#6eb4c4" strokeWidth="1.6" />
        <path d="M24 21l1.8 24" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
        <path d="M39 22l-1.2 18" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
      </svg>
    );
  }

  if (archetype === "bakingSheet") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <g transform="rotate(-14 32 34)">
          <rect x="7" y="19" width="50" height="30" rx="5" fill="rgba(15,58,56,0.18)" transform="translate(2, 4)" />
          <rect x="7" y="19" width="50" height="30" rx="5" fill="#c8d5df" stroke="#7d8f9d" strokeWidth="2" />
          <rect x="11.5" y="23.5" width="41" height="21" rx="2.5" fill="#aebec9" stroke="#8ea0ae" strokeWidth="1.2" />
          <path d="M15 27h22" stroke="#eef4f8" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
        </g>
      </svg>
    );
  }

  if (archetype === "silverware") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <g transform="rotate(-16 32 32)">
          {/* Fork */}
          <rect x="20" y="30" width="5" height="25" rx="2.5" fill="#9fb0bd" stroke="#6c7d8a" strokeWidth="1.2" />
          <path d="M17 11v13c0 3.5 2.5 6 5.5 6s5.5-2.5 5.5-6V11" stroke="#6c7d8a" strokeWidth="1.4" fill="#cdd9e2" />
          <line x1="20.5" y1="11" x2="20.5" y2="22" stroke="#6c7d8a" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="24.5" y1="11" x2="24.5" y2="22" stroke="#6c7d8a" strokeWidth="1.5" strokeLinecap="round" />
          {/* Knife */}
          <rect x="38" y="32" width="5.5" height="23" rx="2.7" fill="#9fb0bd" stroke="#6c7d8a" strokeWidth="1.2" />
          <path d="M38 33V12c0-2 5.5-2 7 4v17h-7z" fill="#dde7ef" stroke="#6c7d8a" strokeWidth="1.3" />
        </g>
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
