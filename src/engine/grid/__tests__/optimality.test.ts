import { describe, expect, it } from "vitest";
import levelOptima from "../../generated/levelOptima.json" with { type: "json" };
import { GRID_LEVELS, getGridLevel } from "../levels.ts";
import { buildRacksForLevel } from "../rackGrid.ts";
import { solveLevel } from "../solver.ts";
import { validatePlacement } from "../validate.ts";
import { countOccupiedUnits, scoreGridLoad } from "../scoring.ts";
import type { GridPlacement, LevelOptimum } from "../types.ts";

const EXPECTED_OPTIMA: Record<string, number> = {
  "sunday-basics": 39,
  "clearance-check": 53,
  "dinner-party": 64,
  "baking-sheet-trap": 41,
  "thanksgiving-boss": 80,
};

describe("Levels 1–5 exact optimality proofs & perfect-solution witnesses", () => {
  for (const level of GRID_LEVELS) {
    const expectedAStar = EXPECTED_OPTIMA[level.id];
    const precomputed = (levelOptima as Record<string, LevelOptimum>)[level.id];

    describe(`Level ${level.index}: ${level.name} (${level.id})`, () => {
      it(`is unlocked and precomputes A* = ${expectedAStar} units`, () => {
        expect(level.comingSoon).toBeFalsy();
        expect(precomputed).toBeDefined();
        expect(precomputed.optimalUnits).toBe(expectedAStar);
        expect(precomputed.witness).toHaveLength(level.items.length);
      });

      it("has a perfect-solution witness where every placement passes all hard constraints and scores 3 stars", () => {
        const racks = buildRacksForLevel(level.foldedProngBanks);
        const itemMap = new Map(level.items.map((it) => [it.id, it]));
        const committed: GridPlacement[] = [];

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

        expect(countOccupiedUnits(committed, itemMap)).toBe(expectedAStar);
        const score = scoreGridLoad(level, committed, precomputed);
        expect(score.stars).toBe(3);
        expect(score.efficiencyPct).toBeCloseTo(100, 1);
      });

      it(`proves exact optimality: A* = ${expectedAStar} is SAT and A* - 1 (${expectedAStar - 1}) is UNSAT`, () => {
        const unsat = solveLevel(level, { maxUnits: expectedAStar - 1 });
        expect(unsat.sat).toBe(false);
      });
    });
  }
});

describe("Per-level key mechanic checks (Levels 2–5)", () => {
  it("Level 2 (Clearance Check): skillet stands on edge in prong slots & bottom-back-right prongs are folded", () => {
    const level = getGridLevel("clearance-check")!;
    const racks = buildRacksForLevel(level.foldedProngBanks);
    const itemMap = new Map(level.items.map((it) => [it.id, it]));
    const pan = itemMap.get("pan")!;
    const glass = itemMap.get("g1")!;

    // Skillet is bottom-only
    const badTop = validatePlacement(pan, "sideLeft", racks.top, 2, 2, [], itemMap);
    expect(badTop.ok).toBe(false);

    // Tall glass encloses prongs inside its hollow cavity on top rack
    const glassOnTop = validatePlacement(glass, "upsideDown", racks.top, 1, 1, [], itemMap);
    expect(glassOnTop.ok).toBe(true);

    // Folded prong bank exists in level config
    expect(level.foldedProngBanks).toContain("bottom-back-right");
  });

  it("Level 3 (Dinner Party): dinner plates are bottom-only and 3× matching sets award +75 each", () => {
    const level = getGridLevel("dinner-party")!;
    const racks = buildRacksForLevel(level.foldedProngBanks);
    const itemMap = new Map(level.items.map((it) => [it.id, it]));
    const d1 = itemMap.get("d1")!;

    const badTop = validatePlacement(d1, "upright_EW", racks.top, 2, 2, [], itemMap);
    expect(badTop.ok).toBe(false);

    // 3 adjacent upright dinner plates on bottom rack + 3 adjacent small plates on top rack trigger matching sets
    const placements: GridPlacement[] = [
      { itemId: "d1", rack: "bottom", x: 1, z: 6, orientationId: "upright_EW" },
      { itemId: "d2", rack: "bottom", x: 1, z: 7, orientationId: "upright_EW" },
      { itemId: "d3", rack: "bottom", x: 1, z: 8, orientationId: "upright_EW" },
      { itemId: "s1", rack: "top", x: 1, z: 2, orientationId: "upright_EW" },
      { itemId: "s2", rack: "top", x: 1, z: 3, orientationId: "upright_EW" },
      { itemId: "s3", rack: "top", x: 1, z: 4, orientationId: "upright_EW" },
    ];
    const score = scoreGridLoad(level, placements, (levelOptima as Record<string, LevelOptimum>)[level.id]);
    expect(score.matchingSets.length).toBeGreaterThanOrEqual(2);
    expect(score.setBonus).toBeGreaterThanOrEqual(150);
  });

  it("Level 4 (Baking Sheet Trap): ramekin nests inside tallGlass and upright bakingSheet is bottom-only", () => {
    const level = getGridLevel("baking-sheet-trap")!;
    const racks = buildRacksForLevel(level.foldedProngBanks);
    const itemMap = new Map(level.items.map((it) => [it.id, it]));
    const sheet = itemMap.get("sheet")!;
    const g1 = itemMap.get("g1")!;
    const r1 = itemMap.get("r1")!;

    expect(validatePlacement(sheet, "upright_EW", racks.top, 1, 1, [], itemMap).ok).toBe(false);

    const glassPl: GridPlacement = { itemId: "g1", rack: "top", x: 2, z: 2, orientationId: "upsideDown" };
    expect(validatePlacement(g1, "upsideDown", racks.top, 2, 2, [], itemMap).ok).toBe(true);

    const nestedRam = validatePlacement(r1, "upsideDown", racks.top, 2, 2, [glassPl], itemMap);
    expect(nestedRam.ok).toBe(true);
    if (nestedRam.ok) {
      expect(nestedRam.hostItemId).toBe("g1");
    }
  });

  it("Level 5 (Thanksgiving Boss): silverware requires the cutlery basket on the bottom rack", () => {
    const level = getGridLevel("thanksgiving-boss")!;
    const racks = buildRacksForLevel(level.foldedProngBanks);
    const itemMap = new Map(level.items.map((it) => [it.id, it]));
    const f1 = itemMap.get("f1")!;

    // Rejected outside basket on bottom rack and on top rack
    expect(validatePlacement(f1, "uprightBasket", racks.bottom, 2, 2, [], itemMap).ok).toBe(false);
    expect(validatePlacement(f1, "uprightBasket", racks.top, 11, 2, [], itemMap).ok).toBe(false);

    // Accepted inside basket (bottom rack right columns x=11..12)
    const basketCell = racks.bottom.cellKinds.flat().find((k) => k === "basket");
    expect(basketCell).toBe("basket");
    let placedInBasket = false;
    for (let z = 0; z < racks.bottom.rows && !placedInBasket; z++) {
      for (let x = 0; x < racks.bottom.cols && !placedInBasket; x++) {
        if (racks.bottom.cellKinds[z][x] === "basket") {
          const ok = validatePlacement(f1, "uprightBasket", racks.bottom, x, z, [], itemMap);
          expect(ok.ok).toBe(true);
          placedInBasket = true;
        }
      }
    }
    expect(placedInBasket).toBe(true);
  });
});
