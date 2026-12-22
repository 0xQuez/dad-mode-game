import { describe, expect, it } from "vitest";
import { LEVELS, Load, chooseAutoPose, naturalOrientations, BOWL_EDGE_FRONT, FRONT_SNAP_CM, getPoseMatrix, applyM3 } from "../index";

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

describe("round 5: dishes face the door", () => {
  // Old fallback "side" stood the bowl on edge with its mouth toward the left wall.
  const OLD_BOWL_SIDE_LEFT = "side";

  it("a bowl that cannot lie face-down stands on edge facing the front (door, +z)", () => {
    const load = Load.forLevel(LEVELS[0]);
    let checked = 0;
    for (const rack of ["top", "bottom"] as const) {
      for (let x = -25; x <= 25; x += 1.25) {
        for (let z = -23; z <= 23; z += 1.25) {
          const faceDown = load.preview({ itemId: "bowl", orientation: "upsideDown", rack, x, z });
          const oldSide = load.preview({ itemId: "bowl", orientation: OLD_BOWL_SIDE_LEFT, rack, x, z });
          if (faceDown.ok || !oldSide.ok) continue;
          const pose = chooseAutoPose(load, "bowl", "bowl", rack, x, z);
          expect(pose.result.ok).toBe(true);
          expect(pose.orientation).not.toBe("mouthUp");
          expect(["upsideDown", BOWL_EDGE_FRONT]).toContain(pose.orientation);
          if (pose.orientation === BOWL_EDGE_FRONT) {
            const m = getPoseMatrix("bowl", pose.orientation);
            const mouth = applyM3(m, [0, -1, 0]); // bowl mouth opens toward canonical -y
            expect(mouth[2]).toBeGreaterThan(0.5);
          }
          expect(Math.hypot(pose.x - x, pose.z - z)).toBeLessThanOrEqual(FRONT_SNAP_CM + 1e-9);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it("bowl on the right side of the top rack (the playtest spot) faces front, not left", () => {
    const load = Load.forLevel(LEVELS[0]);
    for (const [x, z] of [[14, -2], [12, 4], [15, 10], [20, -8], [10, 8]] as const) {
      const pose = chooseAutoPose(load, "bowl", "bowl", "top", x, z);
      expect(pose.result.ok).toBe(true);
      expect(pose.orientation).toBe(BOWL_EDGE_FRONT);
    }
  });

  it("standing plates face the front (door), snapping nearby instead of turning side-on", () => {
    const load = Load.forLevel(LEVELS[0]);
    let checked = 0;
    for (const rack of ["top", "bottom"] as const) {
      for (let x = -25; x <= 25; x += 1.25) {
        for (let z = -23; z <= 23; z += 1.25) {
          const pose = chooseAutoPose(load, "s1", "smallPlate", rack, x, z);
          if (!pose.result.ok) continue;
          expect(pose.orientation).toBe("upright");
          const normal = applyM3(getPoseMatrix("smallPlate", pose.orientation), [0, 1, 0]);
          expect(normal[2]).toBeGreaterThan(0.5); // eating side toward +z (door)
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it("saucepan keeps its mouth-down handle logic", () => {
    const load = Load.forLevel(LEVELS[0]);
    const pose = chooseAutoPose(load, "pot", "saucepan", "bottom", -10, -8);
    expect(pose.orientation).toMatch(/^upsideDown/);
    expect(pose.x).toBe(-10);
    expect(pose.z).toBe(-8);
  });
});
