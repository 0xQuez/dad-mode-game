export const FLASH_IN_MS = 180;
export const FLASH_HOLD_MS = 50;
export const FLASH_OUT_MS = 240;
export const FLASH_TOTAL_MS = FLASH_IN_MS + FLASH_HOLD_MS + FLASH_OUT_MS;

function easeInQuad(t: number): number {
  return t * t;
}

function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

/** White overlay opacity for the start → level-select flash. Peak is fully opaque. */
export function flashOpacity(elapsedMs: number): number {
  if (elapsedMs <= 0) return 0;
  if (elapsedMs < FLASH_IN_MS) return easeInQuad(elapsedMs / FLASH_IN_MS);
  if (elapsedMs < FLASH_IN_MS + FLASH_HOLD_MS) return 1;
  if (elapsedMs < FLASH_TOTAL_MS) {
    const t = (elapsedMs - FLASH_IN_MS - FLASH_HOLD_MS) / FLASH_OUT_MS;
    return 1 - easeOutQuad(t);
  }
  return 0;
}

export function flashReachedPeak(elapsedMs: number): boolean {
  return elapsedMs >= FLASH_IN_MS;
}

export function flashFinished(elapsedMs: number): boolean {
  return elapsedMs >= FLASH_TOTAL_MS;
}
