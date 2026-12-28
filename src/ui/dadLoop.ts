import { LOBBY_ASSETS } from "./lobbyConfig.ts";

/** Designer loop: 150 frames, 15 fps, 10.0s, play 0..149 and wrap. */
export const DAD_LOOP = {
  fps: 15,
  frameCount: 150,
  frameWidth: 520,
  frameHeight: 1047,
  /** Sole-bottom anchor in full-frame pixels. */
  feetX: 300,
  feetY: 1026,
} as const;

export function dadFrameSrc(index: number): string {
  const clamped = Math.max(0, Math.min(DAD_LOOP.frameCount - 1, Math.floor(index)));
  return `${LOBBY_ASSETS.frames}/dad_${String(clamped).padStart(3, "0")}.webp`;
}

/** Time-based frame index. Elapsed time wraps across the 10s loop. */
export function loopFrameIndex(elapsedMs: number, fps = DAD_LOOP.fps, count = DAD_LOOP.frameCount): number {
  if (count <= 0) return 0;
  const loopMs = (count * 1000) / fps;
  const wrapped = ((elapsedMs % loopMs) + loopMs) % loopMs;
  return Math.min(count - 1, Math.floor((wrapped * fps) / 1000));
}
