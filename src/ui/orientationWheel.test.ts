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
