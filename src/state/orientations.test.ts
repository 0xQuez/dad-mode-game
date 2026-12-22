import { describe, expect, it } from "vitest";
import { ARCHETYPES, defaultOrientation, isOrientation } from "../engine";
import { rotateOnAxis, shortOrientationLabel } from "./orientations";

describe("orientation helpers", () => {
  it("rotateOnAxis produces valid orientations and readable labels on all three axes", () => {
    for (const a of ARCHETYPES) {
      let cur = defaultOrientation(a);
      for (const axis of ["x", "y", "z"] as const) {
        for (const dir of [1, -1] as const) {
          cur = rotateOnAxis(a, cur, axis, dir);
          expect(isOrientation(a, cur)).toBe(true);
          expect(shortOrientationLabel(a, cur).length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("standing a bowl on edge then spinning on Y cycles through all four wall facings", () => {
    // Bowl starts upsideDown; pitch +90 around X to stand on edge, then spin around Y
    let cur = rotateOnAxis("bowl", "upsideDown", "x", 1);
    const labels: string[] = [];
    for (let i = 0; i < 4; i++) {
      labels.push(shortOrientationLabel("bowl", cur));
      cur = rotateOnAxis("bowl", cur, "y", 1);
    }
    expect(new Set(labels)).toEqual(
      new Set([
        "On Edge · Facing Front",
        "On Edge · Facing Right",
        "On Edge · Facing Back",
        "On Edge · Facing Left",
      ]),
    );
  });
});
