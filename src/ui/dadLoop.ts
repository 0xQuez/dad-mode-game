/** Designer loop: 120 frames, 12 fps, 10.0s, play 0..119 and wrap. */
export const DAD_LOOP = {
  fps: 12,
  frameCount: 120,
  frameWidth: 384,
  frameHeight: 786,
  /** Feet anchor in full-frame pixels. */
  feetX: 197,
  feetY: 777,
} as const;

export function dadFrameSrc(index: number): string {
  const clamped = Math.max(0, Math.min(DAD_LOOP.frameCount - 1, Math.floor(index)));
  return `/assets/lobby/dad/dad_${String(clamped).padStart(3, "0")}.webp`;
}

/** Time-based frame index. Elapsed time wraps across the 10s loop. */
export function loopFrameIndex(elapsedMs: number, fps = DAD_LOOP.fps, count = DAD_LOOP.frameCount): number {
  if (count <= 0) return 0;
  const loopMs = (count * 1000) / fps;
  const wrapped = ((elapsedMs % loopMs) + loopMs) % loopMs;
  return Math.min(count - 1, Math.floor((wrapped * fps) / 1000));
}
