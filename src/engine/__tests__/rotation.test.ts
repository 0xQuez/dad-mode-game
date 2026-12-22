import { describe, expect, it } from "vitest";
import {
  ALL_24_ROTATIONS,
  IDENTITY_M3,
  Load,
  detM3,
  getMask,
  getPoseMatrix,
  matricesEqual,
  matrixToOrientationId,
  orientationIdToMatrix,
  rotateMatrix,
  rotateOrientationAxis,
} from "../index";

describe("3-axis rotation group (24 orientations)", () => {
  it("generates all 24 distinct right-handed 90-degree rotations", () => {
    expect(ALL_24_ROTATIONS).toHaveLength(24);
    const ids = new Set(ALL_24_ROTATIONS.map((r) => r.id));
    expect(ids.size).toBe(24);
    for (const r of ALL_24_ROTATIONS) {
      expect(detM3(r.matrix)).toBe(1);
      expect(orientationIdToMatrix(r.id)).toEqual(r.matrix);
    }
  });

  it("four +90° (or -90°) turns on any single axis return to the start", () => {
    for (const axis of ["x", "y", "z"] as const) {
      for (const dir of [1, -1] as const) {
        let m = IDENTITY_M3;
        for (let i = 0; i < 4; i++) {
          m = rotateMatrix(m, axis, dir);
        }
        expect(matricesEqual(m, IDENTITY_M3)).toBe(true);
      }
    }
  });

  it("+90° followed by -90° on any axis is an identity round-trip", () => {
    const start = rotateMatrix(rotateMatrix(IDENTITY_M3, "x", 1), "z", 1);
    for (const axis of ["x", "y", "z"] as const) {
      const roundTrip = rotateMatrix(rotateMatrix(start, axis, 1), axis, -1);
      expect(matricesEqual(roundTrip, start)).toBe(true);
    }
  });

  it("composing tilt (X) then spin (Y) on a bowl rotates its thin footprint from Z to X", () => {
    // Upside-down bowl: wide in X and Z (~15 cm), short in Y (~5-6 cm)
    const flat = getMask("bowl", "upsideDown");
    expect(flat.sizeCm[1]).toBeLessThan(8);
    expect(flat.sizeCm[0]).toBeGreaterThan(13);
    expect(flat.sizeCm[2]).toBeGreaterThan(13);

    // Tilt +90° around X: stands on edge facing front/back -> thin in Z, tall in Y, wide in X
    const onEdgeZ = rotateOrientationAxis("bowl", "upsideDown", "x", 1);
    const maskEdgeZ = getMask("bowl", onEdgeZ);
    expect(maskEdgeZ.sizeCm[2]).toBeLessThan(8);
    expect(maskEdgeZ.sizeCm[1]).toBeGreaterThan(13);
    expect(maskEdgeZ.sizeCm[0]).toBeGreaterThan(13);

    // Spin +90° around Y from that standing pose: now thin in X, tall in Y, wide in Z
    const onEdgeX = rotateOrientationAxis("bowl", onEdgeZ, "y", 1);
    const maskEdgeX = getMask("bowl", onEdgeX);
    expect(maskEdgeX.sizeCm[0]).toBeLessThan(8);
    expect(maskEdgeX.sizeCm[1]).toBeGreaterThan(13);
    expect(maskEdgeX.sizeCm[2]).toBeGreaterThan(13);

    // Two more Y spins + one more returns to the exact same onEdgeZ pose matrix
    const backToZ = rotateOrientationAxis(
      "bowl",
      rotateOrientationAxis("bowl", rotateOrientationAxis("bowl", onEdgeX, "y", 1), "y", 1),
      "y",
      1,
    );
    expect(matricesEqual(getPoseMatrix("bowl", backToZ), getPoseMatrix("bowl", onEdgeZ))).toBe(true);
  });

  it("all 24 orientations rasterize cleanly with valid masks for bowls and mugs", () => {
    for (const archetype of ["bowl", "mug"] as const) {
      for (const { id } of ALL_24_ROTATIONS) {
        const m = getMask(archetype, id);
        expect(m.shellCount).toBeGreaterThan(0);
        expect(m.min[1]).toBe(0);
        expect(m.centerCm[1]).toBeGreaterThan(0);
      }
    }
  });

  it("mouth-up saucepan rotated around Y still flags spray-wand clearance in all 4 yaw directions", () => {
    let orient = rotateOrientationAxis("saucepan", "upsideDown", "x", 1);
    orient = rotateOrientationAxis("saucepan", orient, "x", 1); // 180° -> mouth-up
    // Offset slightly from the wall the handle points toward so the 24 cm reach stays inside the rack
    const spots: [number, number][] = [
      [-3, 3],
      [-1, -1],
      [-3, -6],
      [-10, -2],
    ];
    for (let i = 0; i < 4; i++) {
      const load = new Load([{ id: "pot", archetype: "saucepan" }]);
      const [x, z] = spots[i];
      const res = load.preview({ itemId: "pot", orientation: orient, rack: "bottom", x, z });
      expect(res.ok, `yaw ${i} (${orient}): ${res.message}`).toBe(true);
      expect(res.sprayWandBlocked).toBe(true);
      orient = rotateOrientationAxis("saucepan", orient, "y", 1);
    }
  });

  it("rejects malformed or left-handed orientation strings", () => {
    expect(orientationIdToMatrix("bogus")).toBeNull();
    // Left-handed (+x, +y, -z) has det = -1 and must be rejected
    expect(orientationIdToMatrix("+x,+y,-z")).toBeNull();
    expect(matrixToOrientationId(IDENTITY_M3)).toBe("+x,+y,+z");
  });
});
