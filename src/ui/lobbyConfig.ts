/** Painted lobby layout. All positions are pixels in the 1080×1920 background. */
export const LOBBY_BG = { width: 1080, height: 1920 } as const;

export const LOBBY_ASSETS = {
  background: "/assets/lobby/bg-kitchen.webp",
  dad: "/assets/lobby/dad.webp",
  dadHead: "/assets/lobby/dad-head.webp",
  dadBody: "/assets/lobby/dad-body.webp",
  steam: "/assets/lobby/steam.webp",
} as const;

/** Placement from the designer composite: Dad 540px tall, top-left (284, 960), feet ~y1500. */
export const LOBBY_DAD = {
  frameW: 778,
  frameH: 1804,
  heightPx: 540,
  leftPx: 284,
  topPx: 960,
  /** Neck pivot in the shared 778×1804 Dad frame. */
  headPivotX: 330,
  headPivotY: 420,
} as const;

/**
 * Steam rises from the mustard teapot on the left shelf.
 * Lid top is ~y965; the spout tip is ~ (30, 992). The sprite's tail sits
 * left of its center, so anchorX/anchorY are the tail point, not the box center.
 */
export const LOBBY_STEAM = {
  widthPx: 70,
  heightPx: 70 * (756 / 366),
  /** Tail of the wisp, in background pixels: just above the lid / spout. */
  anchorX: 78,
  /** Box bottom; the visible tail sits a little above this, just over the lid. */
  anchorY: 992,
  /** Steam asset tail, as a fraction of sprite width. */
  tailXRatio: 132 / 366,
  risePx: 40,
} as const;

export const LOBBY_PENDANTS = [
  { x: 292, y: 548, sizePx: 150 },
  { x: 808, y: 528, sizePx: 150 },
] as const;

export function bgPct(px: number, axis: "x" | "y"): string {
  const span = axis === "x" ? LOBBY_BG.width : LOBBY_BG.height;
  return `${((px / span) * 100).toFixed(3)}%`;
}

export function dadWidthPx(): number {
  return (LOBBY_DAD.frameW * LOBBY_DAD.heightPx) / LOBBY_DAD.frameH;
}
