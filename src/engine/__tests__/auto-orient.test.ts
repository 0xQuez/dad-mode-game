import { describe, expect, it } from "vitest";
import { LEVELS, Load, chooseAutoPose, naturalOrientations } from "../index";

describe("auto-orientation", () => {
  it("plates auto-stand upright on the top rack and settle with a forward lean", () => {
    const load = Load.forLevel(LEVELS[0]);
    const pose = chooseAutoPose(load, "s1", "smallPlate", "top", -14, -5);
    expect(pose.orientation).toBe("upright");
    expect(pose.result.ok).toBe(true);
    expect(pose.result.leanDeg).toBeGreaterThan(0);
  });

  it("bowls auto-pose upside-down (face-down) on both top and bottom racks", () => {
    const load = Load.forLevel(LEVELS[0]);
    const topPose = chooseAutoPose(load, "bowl", "bowl", "top", 12, -9);
    expect(topPose.orientation).toBe("upsideDown");
    expect(topPose.result.ok).toBe(true);

    const bottomPose = chooseAutoPose(load, "bowl", "bowl", "bottom", -10, -8);
    expect(bottomPose.orientation).toBe("upsideDown");
    expect(bottomPose.result.ok).toBe(true);
  });

  it("saucepan auto-poses mouth-down on the bottom rack and picks a handle direction that fits", () => {
    const load = Load.forLevel(LEVELS[0]);
    const pose = chooseAutoPose(load, "pot", "saucepan", "bottom", -10, -8);
    expect(pose.orientation).toMatch(/^upsideDown/);
    expect(pose.result.ok).toBe(true);
    expect(pose.result.sprayWandBlocked).toBe(false);

    // Near the front wall where handle-front sticks out, it rotates handle to another mouth-down direction rather than tipping on edge
    const nearFront = chooseAutoPose(load, "pot", "saucepan", "bottom", -10, 12);
    expect(nearFront.orientation).toMatch(/^upsideDown/);
    expect(nearFront.result.ok).toBe(true);
    expect(nearFront.result.sprayWandBlocked).toBe(false);
  });

  it("returns the first natural pose with its failing preview when nothing fits at an invalid spot", () => {
    const load = Load.forLevel(LEVELS[0]);
    // Far outside the rack boundary
    const pose = chooseAutoPose(load, "bowl", "bowl", "top", 23, 23);
    expect(pose.orientation).toBe(naturalOrientations("bowl", "top")[0]);
    expect(pose.result.ok).toBe(false);
  });
});
