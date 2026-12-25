import { describe, expect, it } from "vitest";
import levelOptima from "../../generated/levelOptima.json" with { type: "json" };
import { getGridLevel } from "../levels.ts";
import { buildRacksForLevel } from "../rackGrid.ts";
import { solveLevel } from "../solver.ts";
import { validatePlacement } from "../validate.ts";
import { countOccupiedUnits } from "../scoring.ts";
import type { GridPlacement, LevelOptimum } from "../types.ts";

describe("Level 1 (Sunday Basics) exact optimality proof", () => {
  const level1 = getGridLevel("sunday-basics")!;
  const precomputed = (levelOptima as Record<string, LevelOptimum>)["sunday-basics"];

  it("precomputes A* = 42 units for Level 1", () => {
    expect(precomputed).toBeDefined();
    expect(precomputed.optimalUnits).toBe(42);
    expect(precomputed.witness).toHaveLength(level1.items.length);
  });

  it("has a witness where every single placement passes all hard constraints", () => {
    const racks = buildRacksForLevel(level1.foldedProngBanks);
    const itemMap = new Map(level1.items.map((it) => [it.id, it]));
    const committed: GridPlacement[] = [];

    // Place hosts before guests
    const ordered = [...precomputed.witness].sort((a, b) => (a.hostItemId ? 1 : 0) - (b.hostItemId ? 1 : 0));
    for (const pl of ordered) {
      const it = itemMap.get(pl.itemId)!;
      const res = validatePlacement(it, pl.orientationId, racks[pl.rack], pl.x, pl.z, committed, itemMap);
      expect(res.ok, `witness placement for ${pl.itemId} failed: ${JSON.stringify(res)}`).toBe(true);
      if (res.ok && pl.hostItemId) {
        expect(res.hostItemId).toBe(pl.hostItemId);
      }
      committed.push(pl);
    }

    expect(countOccupiedUnits(committed, itemMap)).toBe(42);
  });

  it("proves optimality: solveLevel finds A* = 42 and A* - 1 (41) is UNSAT", () => {
    const solved = solveLevel(level1);
    expect(solved.sat).toBe(true);
    if (solved.sat) {
      expect(solved.optimum.optimalUnits).toBe(42);
    }

    const unsat = solveLevel(level1, { maxUnits: 41 });
    expect(unsat.sat).toBe(false);
  });
});
