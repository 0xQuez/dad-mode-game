import { describe, expect, it } from "vitest";
import {
  ALL_24_ROTATIONS,
  IDENTITY_M3,
  SAUCEPAN,
  applyM3,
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

  it("saucepan has handle voxels in exactly one direction across all 24 orientations", () => {
    for (const { id } of ALL_24_ROTATIONS) {
      const mask = getMask("saucepan", id);
      const fwd = getPoseMatrix("saucepan", id);
      const hDir = applyM3(fwd, [0, 0, 1]);
      const upDir = applyM3(fwd, [0, 1, 0]);
      // Body centre in mask cm: canonical (0, H/2, 0) rotated by fwd + pivot
      const bodyCenter: [number, number, number] = [
        mask.pivot[0] + upDir[0] * (SAUCEPAN.height / 2),
        mask.pivot[1] + upDir[1] * (SAUCEPAN.height / 2),
        mask.pivot[2] + upDir[2] * (SAUCEPAN.height / 2),
      ];
      let handleVoxels = 0;
      for (let i = 0; i < mask.shellCount; i++) {
        const vx = mask.shell[i * 3] * 1.25;
        const vy = (mask.shell[i * 3 + 1] + 0.5) * 1.25;
        const vz = mask.shell[i * 3 + 2] * 1.25;
        const dx = vx - bodyCenter[0];
        const dy = vy - bodyCenter[1];
        const dz = vz - bodyCenter[2];
        const along = dx * hDir[0] + dy * hDir[1] + dz * hDir[2];
        const radialSq = dx * dx + dy * dy + dz * dz;
        // Any voxel outside the cylindrical pan body (+ small raster margin) must extend strictly along +hDir
        if (radialSq > (SAUCEPAN.radius + 2.2) ** 2) {
          handleVoxels++;
          expect(along, `orientation ${id}: stray voxel outside body not along handle dir`).toBeGreaterThan(SAUCEPAN.radius - 1);
          const perpSq = radialSq - along * along;
          expect(Math.sqrt(Math.max(0, perpSq)), `orientation ${id}: stray voxel perpendicular to handle`).toBeLessThan(SAUCEPAN.height + 1);
        }
      }
      expect(handleVoxels, `orientation ${id} should have handle voxels`).toBeGreaterThan(5);
    }
  });

  it("mouth-up saucepan with handle front has no phantom vertical handle and clears the spray wand", () => {
    // Flip upsideDown 180° around X -> mouthUp (handle back), then 180° around Y -> mouthUp, handle front
    let orient = rotateOrientationAxis("saucepan", "upsideDown", "x", 1);
    orient = rotateOrientationAxis("saucepan", orient, "x", 1);
    orient = rotateOrientationAxis("saucepan", orient, "y", 1);
    orient = rotateOrientationAxis("saucepan", orient, "y", 1);
    const load = new Load([{ id: "pot", archetype: "saucepan" }]);
    const res = load.preview({ itemId: "pot", orientation: orient, rack: "bottom", x: -3, z: -6 });
    expect(res.ok, res.message).toBe(true);
    expect(res.sprayWandBlocked).toBe(false);
    // Total height of mouth-up saucepan must match SAUCEPAN.height (no raised phantom handle)
    const mask = getMask("saucepan", orient);
    expect(mask.sizeCm[1]).toBeLessThanOrEqual(SAUCEPAN.height + 2.5);
  });

  it("rejects malformed or left-handed orientation strings", () => {
    expect(orientationIdToMatrix("bogus")).toBeNull();
    // Left-handed (+x, +y, -z) has det = -1 and must be rejected
    expect(orientationIdToMatrix("+x,+y,-z")).toBeNull();
    expect(matrixToOrientationId(IDENTITY_M3)).toBe("+x,+y,+z");
  });
});
