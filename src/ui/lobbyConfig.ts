/** Painted lobby layout. All positions are pixels in the 1080×1920 background. */
export const LOBBY_BG = { width: 1080, height: 1920 } as const;

export const LOBBY_ASSETS = {
  background: "/assets/lobby/bg-kitchen.webp",
  banner: "/assets/lobby/banner.webp",
} as const;

/** Pose frames share one 900×1120 canvas. Boots sit at (450, 1080) in every frame. */
export const LOBBY_POSE_ASSETS = {
  sip: "/assets/lobby/pose-sip.webp",
  hold: "/assets/lobby/pose-hold.webp",
  phoneOut: "/assets/lobby/pose-phone-out.webp",
  scroll: "/assets/lobby/pose-scroll.webp",
  scrollB: "/assets/lobby/pose-scroll-b.webp",
} as const;

/**
 * Scale 0.59 → 531×660, top-left (−25, 927).
 * Feet land near (240, 1565); hips rest on the left counter run.
 */
export const LOBBY_DAD = {
  frameW: 900,
  frameH: 1120,
  widthPx: 531,
  heightPx: 660,
  leftPx: -25,
  topPx: 927,
} as const;

/** Soft contact shadow under the boots. */
export const LOBBY_DAD_SHADOW = {
  widthPx: 150,
  heightPx: 28,
  centerX: 240,
  centerY: 1568,
} as const;

/**
 * Cherry beam, full width. Top-left (0, 233), 1080×247.
 * Pendant cords meet the cups at x 203 / 900, y ~478.
 */
export const LOBBY_BANNER = {
  topPx: 233,
  heightPx: 247,
  widthPx: 1080,
} as const;

export const LOBBY_PENDANTS = [
  { x: 292, y: 548, sizePx: 150 },
  { x: 808, y: 528, sizePx: 150 },
] as const;

export function bgPct(px: number, axis: "x" | "y"): string {
  const span = axis === "x" ? LOBBY_BG.width : LOBBY_BG.height;
  return `${((px / span) * 100).toFixed(3)}%`;
}
