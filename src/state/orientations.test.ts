import { describe, expect, it } from "vitest";
import { ARCHETYPES, isOrientation, defaultOrientation } from "../engine";
import { rotateOrientation, tiltOrientation, shortOrientationLabel } from "./orientations";

describe("orientation helpers", () => {
  it("rotateOrientation and tiltOrientation always return valid presets for every archetype", () => {
    for (const a of ARCHETYPES) {
      let cur = defaultOrientation(a);
      for (let i = 0; i < 6; i++) {
        cur = rotateOrientation(a, cur);
        expect(isOrientation(a, cur)).toBe(true);
        expect(shortOrientationLabel(cur).length).toBeGreaterThan(0);
      }
      cur = defaultOrientation(a);
      for (let i = 0; i < 5; i++) {
        cur = tiltOrientation(a, cur);
        expect(isOrientation(a, cur)).toBe(true);
      }
    }
  });
});