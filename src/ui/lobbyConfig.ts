/** Painted lobby layout. All positions are pixels in the 1080×1920 background. */
export const LOBBY_BG = { width: 1080, height: 1920 } as const;

export const LOBBY_ASSETS = {
  background: "/assets/lobby/bg-kitchen.webp",
  banner: "/assets/lobby/banner.webp",
} as const;

/**
 * Full-size loop frames drawn at scale 0.80 → 307×628, top-left (−32, 968).
 * Feet land at (125, 1590), clear of the island.
 */
export const LOBBY_DAD = {
  frameW: 384,
  frameH: 786,
  widthPx: 307,
  heightPx: 628,
  leftPx: -32,
  topPx: 968,
} as const;

/** Contact shadow under the boots. Drawn in code, not baked into the frames. */
export const LOBBY_DAD_SHADOW = {
  widthPx: 160,
  heightPx: 26,
  centerX: 125,
  centerY: 1590,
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
