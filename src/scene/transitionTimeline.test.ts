import { describe, expect, it } from "vitest";
import {
  REDUCED_TRANSITION_MS,
  TRANSITION_TOTAL_MS,
  sampleTransition,
} from "./transitionTimeline.ts";

describe("transitionTimeline (§16)", () => {
  it("runs 1,500 ms total across all 6 stages", () => {
    expect(TRANSITION_TOTAL_MS).toBe(1500);
    expect(sampleTransition(60).stage).toBe("press");
    expect(sampleTransition(320).stage).toBe("zoom");
    expect(sampleTransition(580).stage).toBe("cut");
    expect(sampleTransition(850).stage).toBe("door");
    expect(sampleTransition(1280).stage).toBe("dive");
    expect(sampleTransition(1480).stage).toBe("arrive");
    expect(sampleTransition(1500).done).toBe(true);
  });

  it("presses button to 0.95 scale and 5px down at 120 ms", () => {
    const s = sampleTransition(119);
    expect(s.buttonScale).toBeCloseTo(0.95, 2);
    expect(s.buttonTranslateY).toBeCloseTo(5, 1);
    expect(s.doorAngleDeg).toBe(0);
  });

  it("swings the door open with overshoot > 90 deg and settles at 90 deg", () => {
    expect(sampleTransition(600).doorAngleDeg).toBe(0);
    const peak = sampleTransition(990).doorAngleDeg;
    expect(peak).toBeGreaterThan(90.5);
    expect(sampleTransition(1100).doorAngleDeg).toBeCloseTo(90, 1);
  });

  it("slides HUD and tray in during the last 150 ms", () => {
    expect(sampleTransition(1300).hudOpacity).toBe(0);
    expect(sampleTransition(1425).hudOpacity).toBeGreaterThan(0.5);
    expect(sampleTransition(1500).hudOpacity).toBe(1);
    expect(sampleTransition(1500).hudTranslateY).toBe(0);
  });

  it("falls back to a 200 ms cross-fade when prefers-reduced-motion is active", () => {
    const mid = sampleTransition(100, true);
    expect(mid.done).toBe(false);
    expect(mid.doorAngleDeg).toBe(90);
    expect(mid.diveProgress).toBe(1);
    expect(mid.othersOpacity).toBeCloseTo(0.5, 2);
    expect(sampleTransition(REDUCED_TRANSITION_MS, true).done).toBe(true);
  });
});
