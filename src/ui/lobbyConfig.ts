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

/** Steam sits over the mustard teapot on the left shelf. */
export const LOBBY_STEAM = {
  widthPx: 72,
  centerX: 140,
  bottomY: 978,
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
