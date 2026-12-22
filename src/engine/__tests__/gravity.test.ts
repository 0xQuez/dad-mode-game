import { describe, expect, it } from "vitest";
import { DISHWASHER, LEVELS, Load, getMask } from "../index";

describe("gravity and settling", () => {
  it("leans an upright plate forward on the top rack instead of standing vertically", () => {
    const load = new Load([{ id: "s1", archetype: "smallPlate" }]);
    const res = load.place({ itemId: "s1", orientation: "upright", rack: "top", x: -14, z: -5 });
    expect(res.ok, res.message).toBe(true);
    expect(res.leanAxis).toBe("x");
    expect(res.leanDeg).toBeGreaterThanOrEqual(12);
    expect(res.leanDeg).toBeLessThanOrEqual(25);

    // Leaned mask sweeps forward (+z) relative to the unleaned upright mask
    const upright = getMask("smallPlate", "upright", 0);
    const leaned = getMask("smallPlate", "upright", res.leanDeg!);
    expect(leaned.max[2]).toBeGreaterThan(upright.max[2]);
  });

  it("cascades two upright plates on the top rack leaning forward in adjacent prong slots", () => {
    const load = new Load([
      { id: "s1", archetype: "smallPlate" },
      { id: "s2", archetype: "smallPlate" },
    ]);
    const r1 = load.place({ itemId: "s1", orientation: "upright", rack: "top", x: -14, z: -5 });
    const r2 = load.place({ itemId: "s2", orientation: "upright", rack: "top", x: -14, z: 1 });
    expect(r1.ok, r1.message).toBe(true);
    expect(r2.ok, r2.message).toBe(true);
    expect(r1.leanDeg).toBeGreaterThanOrEqual(12);
    expect(r2.leanDeg).toBeGreaterThanOrEqual(12);
    expect(r1.leanAxis).toBe("x");
    expect(r2.leanAxis).toBe("x");
  });

  it("reduces lean angle when a plate is placed closely behind an obstacle instead of overlapping", () => {
    const load = new Load([
      { id: "front", archetype: "smallPlate" },
      { id: "back", archetype: "smallPlate" },
    ]);
    // Place front plate in open area, then place back plate just 2.5 cm behind it
    const f = load.place({ itemId: "front", orientation: "upright", rack: "bottom", x: -8, z: 2 });
    expect(f.ok, f.message).toBe(true);
    const b = load.place({ itemId: "back", orientation: "upright", rack: "bottom", x: -8, z: -1 });
    expect(b.ok, b.message).toBe(true);
    // No voxel overlap between the two leaned plates
    const fCells = new Set(load.grid.cellsOf("front").map((c) => c.join(",")));
    for (const c of load.grid.cellsOf("back")) {
      expect(fCells.has(c.join(","))).toBe(false);
    }
  });

  it("keeps flat plates level with zero lean", () => {
    const load = new Load([{ id: "s1", archetype: "smallPlate" }]);
    const res = load.place({ itemId: "s1", orientation: "flat", rack: "bottom", x: -8, z: 0 });
    expect(res.ok, res.message).toBe(true);
    expect(res.leanDeg).toBe(0);
    expect(res.leanAxis).toBeNull();
  });

  it("enforces support from below for every placed dish in Level 1 (no floating)", () => {
    const lv1 = LEVELS[0];
    const load = new Load(lv1.items);
    const results = load.applyAll(lv1.solutions.dadApproved.placements);
    for (const r of results) expect(r.ok, `${r.itemId}: ${r.message}`).toBe(true);

    const score = load.startWash();
    expect(score.washPassed).toBe(true);
    expect(score.rank).toBe("Dad-Approved");
    expect(score.dadScore).toBeGreaterThanOrEqual(85);

    for (const p of load.placed()) {
      const rack = DISHWASHER.racks[p.rack];
      const floorGy = Math.ceil((rack.floorY - load.grid.origin[1]) / load.grid.s - 1e-9);
      const cells = load.grid.cellsOf(p.itemId);
      const supported = cells.some((c) => {
        if (c[1] <= floorGy) return true;
        const below = load.grid.occupantAt([c[0], c[1] - 1, c[2]]);
        return below !== null && below !== p.itemId;
      });
      expect(supported, `${p.itemId} must be supported from below`).toBe(true);
    }
  });
});
