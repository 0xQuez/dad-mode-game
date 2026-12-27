/**
 * Pure helpers for the infinite orientation wheel.
 *
 * The wheel renders the dish's orientations repeated `copies` times in a row and
 * starts in the middle copy. Scrolling moves a "slot" (an index into the repeated
 * list); the logical orientation is slot mod n. When the slot drifts toward either
 * end of the repeated list, the scroll position is shifted by whole copies so the
 * same orientation sits in the middle copy again, which is what makes the loop
 * feel endless.
 */

/** Positive modulo: wrapIndex(-1, 6) === 5. */
export function wrapIndex(i: number, n: number): number {
  if (n <= 0) return 0;
  return ((i % n) + n) % n;
}

/**
 * How many times to repeat the list. Always odd (so there is a true middle copy),
 * and enough repeats that the wheel shows neighbours on both sides and a fast
 * fling can't reach the physical end before we recenter.
 * 1 orientation: a single item, no repeats.
 */
export function repeatCount(n: number): number {
  if (n <= 1) return 1;
  if (n === 2) return 9;
  if (n === 3) return 7;
  if (n <= 5) return 5;
  return 5;
}

/** Slot in the middle copy that shows logical orientation `logical`. */
export function middleSlot(logical: number, n: number, copies: number): number {
  if (n <= 1) return 0;
  const mid = Math.floor(copies / 2);
  return mid * n + wrapIndex(logical, n);
}

/**
 * If `slot` is outside the safe middle band, return the equivalent slot inside it
 * (same orientation, shifted by whole copies). Otherwise return `slot` unchanged.
 * Safe band: the middle copy plus one copy on each side, when copies >= 3.
 */
export function recenterSlot(slot: number, n: number, copies: number): number {
  if (n <= 1 || copies < 3) return slot;
  const total = n * copies;
  const mid = Math.floor(copies / 2);
  const lo = (mid - 1) * n;
  const hi = (mid + 2) * n; // exclusive
  let s = slot;
  while (s < lo) s += n;
  while (s >= hi) s -= n;
  if (s < 0 || s >= total) return middleSlot(wrapIndex(slot, n), n, copies);
  return s;
}

/**
 * Slot showing `logical` that is closest to `fromSlot` (so keyboard jumps and
 * taps on a side item travel the short way around the loop).
 */
export function closestSlotFor(fromSlot: number, logical: number, n: number, copies: number): number {
  if (n <= 1) return 0;
  const total = n * copies;
  const base = wrapIndex(logical, n);
  const currentLogical = wrapIndex(fromSlot, n);
  let delta = base - currentLogical;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  // With an even n and delta exactly n/2, prefer forward for determinism.
  if (n % 2 === 0 && delta === -n / 2) delta = n / 2;
  let target = fromSlot + delta;
  if (target < 0 || target >= total) target = middleSlot(base, n, copies);
  return target;
}

/** Index of the item whose center is nearest to `center` (content coordinates). */
export function nearestSlot(center: number, itemCenters: readonly number[]): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < itemCenters.length; i++) {
    const d = Math.abs(itemCenters[i] - center);
    if (d < bestDist - 0.01) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

/**
 * Visual weight of an item `distance` px from the wheel center, in item pitches.
 * 1 at the center, falling to `min` two or more pitches away.
 */
export function edgeFactor(distancePx: number, pitch: number): number {
  if (pitch <= 0) return 1;
  const t = Math.min(1, Math.abs(distancePx) / (pitch * 2));
  // Smooth ease so neighbours stay readable.
  return 1 - t * t * (3 - 2 * t);
}
