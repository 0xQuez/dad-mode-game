import { describe, expect, it } from "vitest";
import {
  closestSlotFor,
  edgeFactor,
  middleSlot,
  nearestSlot,
  recenterSlot,
  repeatCount,
  wrapIndex,
} from "./orientationWheel.ts";

describe("orientation wheel math", () => {
  it("wraps indices in both directions", () => {
    expect(wrapIndex(0, 6)).toBe(0);
    expect(wrapIndex(6, 6)).toBe(0);
    expect(wrapIndex(7, 6)).toBe(1);
    expect(wrapIndex(-1, 6)).toBe(5);
    expect(wrapIndex(-7, 6)).toBe(5);
    expect(wrapIndex(3, 1)).toBe(0);
    expect(wrapIndex(2, 0)).toBe(0);
  });

  it("repeats small lists more so the wheel never looks sparse, and never repeats a single orientation", () => {
    expect(repeatCount(1)).toBe(1);
    expect(repeatCount(2)).toBeGreaterThanOrEqual(7);
    expect(repeatCount(3)).toBeGreaterThanOrEqual(5);
    for (const n of [2, 3, 4, 5, 6]) expect(repeatCount(n) % 2).toBe(1);
  });

  it("starts in the middle copy", () => {
    expect(middleSlot(0, 6, 5)).toBe(12);
    expect(middleSlot(5, 6, 5)).toBe(17);
    expect(middleSlot(-1, 6, 5)).toBe(17);
    expect(middleSlot(0, 1, 1)).toBe(0);
  });

  it("recenters slots that drift toward either end, keeping the same orientation", () => {
    const n = 6, copies = 5, total = 30;
    for (let s = 0; s < total; s++) {
      const r = recenterSlot(s, n, copies);
      expect(wrapIndex(r, n)).toBe(wrapIndex(s, n));
      expect(r).toBeGreaterThanOrEqual(n);
      expect(r).toBeLessThan(total - n);
    }
    // Already safe: unchanged.
    expect(recenterSlot(14, n, copies)).toBe(14);
    // Single orientation never moves.
    expect(recenterSlot(0, 1, 1)).toBe(0);
  });

  it("stepping past the last orientation wraps to the first and vice versa", () => {
    const n = 6, copies = 5;
    let slot = middleSlot(5, n, copies); // last skillet orientation
    slot = recenterSlot(slot + 1, n, copies);
    expect(wrapIndex(slot, n)).toBe(0);
    slot = recenterSlot(slot - 1, n, copies);
    expect(wrapIndex(slot, n)).toBe(5);
  });

  it("finds the closest copy of a target orientation, going the short way", () => {
    const n = 6, copies = 5;
    const from = middleSlot(0, n, copies); // 12
    expect(closestSlotFor(from, 1, n, copies)).toBe(13);
    expect(closestSlotFor(from, 5, n, copies)).toBe(11); // backwards is shorter
    expect(closestSlotFor(from, 3, n, copies)).toBe(15); // tie on even n goes forward
    const two = middleSlot(0, 2, 9);
    expect(Math.abs(closestSlotFor(two, 1, 2, 9) - two)).toBe(1);
  });

  it("snaps to the nearest item center", () => {
    const centers = [40, 112, 184, 256];
    expect(nearestSlot(40, centers)).toBe(0);
    expect(nearestSlot(70, centers)).toBe(0);
    expect(nearestSlot(80, centers)).toBe(1);
    expect(nearestSlot(250, centers)).toBe(3);
    expect(nearestSlot(999, centers)).toBe(3);
    expect(nearestSlot(-50, centers)).toBe(0);
  });

  it("fades items toward the edges", () => {
    expect(edgeFactor(0, 72)).toBe(1);
    expect(edgeFactor(72, 72)).toBeLessThan(1);
    expect(edgeFactor(72, 72)).toBeGreaterThan(edgeFactor(144, 72));
    expect(edgeFactor(500, 72)).toBe(0);
  });
});

describe("loop crossings and backward steps keep the logical orientation", () => {
  const cases = [2, 3, 4, 5, 6];
  it("walking backward across the loop boundary maps to the previous orientation", () => {
    for (const n of cases) {
      const copies = repeatCount(n);
      // Start on logical 0 in the middle copy and step backward past the boundary.
      let slot = middleSlot(0, n, copies);
      slot -= 1;
      expect(wrapIndex(slot, n)).toBe(n - 1);
      const r = recenterSlot(slot, n, copies);
      expect(wrapIndex(r, n)).toBe(n - 1);
    }
  });

  it("walking forward across the loop boundary maps to the first orientation", () => {
    for (const n of cases) {
      const copies = repeatCount(n);
      let slot = middleSlot(n - 1, n, copies);
      slot += 1;
      expect(wrapIndex(slot, n)).toBe(0);
      expect(wrapIndex(recenterSlot(slot, n, copies), n)).toBe(0);
    }
  });

  it("recentering after drifting backward by several copies preserves the orientation", () => {
    const n = 4;
    const copies = repeatCount(n);
    for (let logical = 0; logical < n; logical++) {
      for (let drift = 0; drift < copies * n; drift++) {
        const slot = middleSlot(logical, n, copies) - drift;
        if (slot < 0) break;
        const r = recenterSlot(slot, n, copies);
        expect(wrapIndex(r, n)).toBe(wrapIndex(slot, n));
      }
    }
  });

  it("nearest slot follows scroll position in both directions, including across a copy boundary", () => {
    const pitch = 78;
    const centers = Array.from({ length: 20 }, (_, i) => 100 + i * pitch);
    const n = 4;
    // Forward: increasing scroll moves to higher slots.
    let prev = nearestSlot(centers[8], centers);
    for (let s = 9; s <= 13; s++) {
      const cur = nearestSlot(centers[s], centers);
      expect(cur).toBe(prev + 1);
      prev = cur;
    }
    // Backward across the boundary between logical 0 (slot 12) and logical 3 (slot 11).
    expect(wrapIndex(nearestSlot(centers[12], centers), n)).toBe(0);
    expect(wrapIndex(nearestSlot(centers[11], centers), n)).toBe(3);
    expect(wrapIndex(nearestSlot(centers[11] + 10, centers), n)).toBe(3);
  });
});
