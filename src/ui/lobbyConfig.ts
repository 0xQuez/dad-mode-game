/** Painted lobby layout. All positions are pixels in the 1080×1920 background. */
export const LOBBY_BG = { width: 1080, height: 1920 } as const;

/** Versioned so a returning browser cannot mix this kitchen with an older file at the same URL. */
export const LOBBY_ASSET_VERSION = "v9";

export const LOBBY_ASSETS = {
  background: `/lobby/${LOBBY_ASSET_VERSION}/bg-kitchen.webp`,
  frames: `/lobby/${LOBBY_ASSET_VERSION}/frames`,
} as const;

/**
 * Full-size 520×1047 frames at scale 1.1204.
 * Top-left (−6.1, 530.5), display 582.6×1173. Feet anchor (330, 1680).
 */
export const LOBBY_DAD = {
  frameW: 520,
  frameH: 1047,
  widthPx: 582.6,
  heightPx: 1173.0,
  leftPx: -6.1,
  topPx: 530.5,
} as const;

/**
 * Wide ambient shadow behind Dad. Tight per-boot contact shadows are baked
 * into each frame, so this is the only shadow the runtime draws.
 */
export const LOBBY_DAD_SHADOW = {
  radiusX: 175,
  radiusY: 16,
  centerX: 330,
  centerY: 1680,
} as const;

/** Top calm wall for the DAD MODE lockup. */
export const LOBBY_LOGO = {
  zoneTopPx: 0,
  zoneBottomPx: 422,
} as const;

export function bgPct(px: number, axis: "x" | "y"): string {
  const span = axis === "x" ? LOBBY_BG.width : LOBBY_BG.height;
  return `${((px / span) * 100).toFixed(3)}%`;
}
