import { describe, expect, it } from "vitest";
import levelOptima from "../../generated/levelOptima.json" with { type: "json" };
import { GRID_LEVELS } from "../levels.ts";
import { buildRacksForLevel } from "../rackGrid.ts";
import { canRestOnFlatUtensil, isCrevicePlacement, validatePlacement } from "../validate.ts";
import { getFootprint } from "../footprints.ts";
import type { DishItem, GridPlacement, LevelOptimum } from "../types.ts";

const item = (id: string, archetype: DishItem["archetype"]): DishItem => ({
  id,
  archetype,
  variantId: "default",
  label: id,
});

const FIRM_REST = "Plate needs a firm rest";
const STEADY_REST = "Needs a firm rest";

describe("spatula cannot rest under plates or on-edge dishes", () => {
  const racks = buildRacksForLevel(["bottom-back-right"]);

  it("blocks a spatula crossing under the middle of an upright small plate, in both placement orders", () => {
    const plate = item("s1", "smallPlate");
    const spat = item("spat", "utensil");
    const map = new Map([
      [plate.id, plate],
      [spat.id, spat],
    ]);

    // Level 5 top-rack screenshot: upright plate, spatula NS through the plate's middle cell.
    const platePl: GridPlacement = {
      itemId: "s1",
      rack: "top",
      x: 4,
      z: 6,
      orientationId: "upright_EW",
    };
    const spatUnderPlate = validatePlacement(spat, "flatCrevice_NS", racks.top, 6, 5, [platePl], map);
    expect(spatUnderPlate).toEqual({ ok: false, code: "UNSTABLE_REST", reason: FIRM_REST });

    const spatPl: GridPlacement = {
      itemId: "spat",
      rack: "top",
      x: 6,
      z: 5,
      orientationId: "flatCrevice_NS",
    };
    const plateOnSpat = validatePlacement(plate, "upright_EW", racks.top, 4, 6, [spatPl], map);
    expect(plateOnSpat).toEqual({ ok: false, code: "UNSTABLE_REST", reason: FIRM_REST });
  });

  it("blocks a spatula overlapping a dinner plate on the bottom rack, in both placement orders", () => {
    const plate = item("d1", "dinnerPlate");
    const spat = item("spat", "utensil");
    const map = new Map([
      [plate.id, plate],
      [spat.id, spat],
    ]);
    const platePl: GridPlacement = {
      itemId: "d1",
      rack: "bottom",
      x: 3,
      z: 4,
      orientationId: "upright_EW",
    };
    expect(validatePlacement(spat, "flatCrevice_NS", racks.bottom, 5, 3, [platePl], map)).toEqual({
      ok: false,
      code: "UNSTABLE_REST",
      reason: FIRM_REST,
    });

    const spatPl: GridPlacement = {
      itemId: "spat",
      rack: "bottom",
      x: 5,
      z: 3,
      orientationId: "flatCrevice_NS",
    };
    expect(validatePlacement(plate, "upright_EW", racks.bottom, 3, 4, [spatPl], map)).toEqual({
      ok: false,
      code: "UNSTABLE_REST",
      reason: FIRM_REST,
    });
  });

  it("blocks a spatula overlapping an upright skillet or baking sheet, in both placement orders", () => {
    const pan = item("pan", "skillet");
    const sheet = item("sheet", "bakingSheet");
    const spat = item("spat", "utensil");
    const map = new Map([
      [pan.id, pan],
      [sheet.id, sheet],
      [spat.id, spat],
    ]);

    const panPl: GridPlacement = {
      itemId: "pan",
      rack: "bottom",
      x: 0,
      z: 0,
      orientationId: "sideLeft",
    };
    expect(validatePlacement(spat, "flatCrevice_EW", racks.bottom, 0, 2, [panPl], map)).toEqual({
      ok: false,
      code: "UNSTABLE_REST",
      reason: STEADY_REST,
    });
    const spatUnderPan: GridPlacement = {
      itemId: "spat",
      rack: "bottom",
      x: 0,
      z: 2,
      orientationId: "flatCrevice_EW",
    };
    expect(validatePlacement(pan, "sideLeft", racks.bottom, 0, 0, [spatUnderPan], map)).toEqual({
      ok: false,
      code: "UNSTABLE_REST",
      reason: STEADY_REST,
    });

    const sheetPl: GridPlacement = {
      itemId: "sheet",
      rack: "bottom",
      x: 0,
      z: 0,
      orientationId: "upright_EW",
    };
    expect(validatePlacement(spat, "flatCrevice_EW", racks.bottom, 0, 0, [sheetPl], map)).toEqual({
      ok: false,
      code: "UNSTABLE_REST",
      reason: STEADY_REST,
    });
    const spatUnderSheet: GridPlacement = {
      itemId: "spat",
      rack: "bottom",
      x: 0,
      z: 0,
      orientationId: "flatCrevice_EW",
    };
    expect(validatePlacement(sheet, "upright_EW", racks.bottom, 0, 0, [spatUnderSheet], map)).toEqual({
      ok: false,
      code: "UNSTABLE_REST",
      reason: STEADY_REST,
    });
  });

  it("still allows a spatula in a valid crevice beside a plate and awards the crevice bonus", () => {
    const plate = item("s1", "smallPlate");
    const spat = item("spat", "utensil");
    const map = new Map([
      [plate.id, plate],
      [spat.id, spat],
    ]);
    const platePl: GridPlacement = {
      itemId: "s1",
      rack: "top",
      x: 1,
      z: 4,
      orientationId: "upright_EW",
    };
    // Spatula NS in the left-wall lane, long sides bounded by the wall and the plate.
    const beside = validatePlacement(spat, "flatCrevice_NS", racks.top, 0, 3, [platePl], map);
    expect(beside.ok).toBe(true);
    if (beside.ok) expect(beside.isCrevice).toBe(true);

    const spatFp = getFootprint("utensil", "flatCrevice_NS");
    expect(
      isCrevicePlacement(spatFp, 0, 3, racks.top, [platePl], map, spat.id),
    ).toBe(true);
  });
});

describe("spatula still tucks under upside-down hollow dishes", () => {
  const racks = buildRacksForLevel([]);

  it("allows a spatula under a mug in both placement orders", () => {
    const mug = item("m1", "mug");
    const spat = item("spat", "utensil");
    const map = new Map([
      [mug.id, mug],
      [spat.id, spat],
    ]);
    const mugPl: GridPlacement = {
      itemId: "m1",
      rack: "top",
      x: 2,
      z: 3,
      orientationId: "upsideDown_E",
    };
    expect(validatePlacement(spat, "flatCrevice_EW", racks.top, 2, 3, [mugPl], map).ok).toBe(true);

    const spatPl: GridPlacement = {
      itemId: "spat",
      rack: "top",
      x: 2,
      z: 3,
      orientationId: "flatCrevice_EW",
    };
    expect(validatePlacement(mug, "upsideDown_E", racks.top, 2, 3, [spatPl], map).ok).toBe(true);
  });

  it("allows a spatula under a bowl, tall glass, saucepan, and ramekin in both placement orders", () => {
    const bowl = item("b1", "bowl");
    const glass = item("g1", "tallGlass");
    const pot = item("pot", "saucepan");
    const ram = item("r1", "ramekin");
    const spat = item("spat", "utensil");
    const map = new Map([
      [bowl.id, bowl],
      [glass.id, glass],
      [pot.id, pot],
      [ram.id, ram],
      [spat.id, spat],
    ]);

    const bowlPl: GridPlacement = { itemId: "b1", rack: "top", x: 3, z: 4, orientationId: "upsideDown" };
    expect(validatePlacement(spat, "flatCrevice_NS", racks.top, 3, 3, [bowlPl], map).ok).toBe(true);
    const spatUnderBowl: GridPlacement = {
      itemId: "spat",
      rack: "top",
      x: 3,
      z: 3,
      orientationId: "flatCrevice_NS",
    };
    expect(validatePlacement(bowl, "upsideDown", racks.top, 3, 4, [spatUnderBowl], map).ok).toBe(true);

    const glassPl: GridPlacement = { itemId: "g1", rack: "top", x: 7, z: 3, orientationId: "upsideDown" };
    expect(validatePlacement(spat, "flatCrevice_NS", racks.top, 7, 3, [glassPl], map).ok).toBe(true);
    const spatUnderGlass: GridPlacement = {
      itemId: "spat",
      rack: "top",
      x: 7,
      z: 3,
      orientationId: "flatCrevice_NS",
    };
    expect(validatePlacement(glass, "upsideDown", racks.top, 7, 3, [spatUnderGlass], map).ok).toBe(true);

    const potPl: GridPlacement = {
      itemId: "pot",
      rack: "bottom",
      x: 4,
      z: 4,
      orientationId: "upsideDown_S",
    };
    expect(validatePlacement(spat, "flatCrevice_EW", racks.bottom, 3, 4, [potPl], map).ok).toBe(true);
    const spatUnderPot: GridPlacement = {
      itemId: "spat",
      rack: "bottom",
      x: 3,
      z: 4,
      orientationId: "flatCrevice_EW",
    };
    expect(validatePlacement(pot, "upsideDown_S", racks.bottom, 4, 4, [spatUnderPot], map).ok).toBe(true);

    const ramPl: GridPlacement = { itemId: "r1", rack: "top", x: 8, z: 6, orientationId: "upsideDown" };
    // Ramekin is 2x2; spatula NS can share one column of the hollow dish.
    expect(validatePlacement(spat, "flatCrevice_NS", racks.top, 8, 5, [ramPl], map).ok).toBe(true);
    const spatUnderRam: GridPlacement = {
      itemId: "spat",
      rack: "top",
      x: 8,
      z: 5,
      orientationId: "flatCrevice_NS",
    };
    expect(validatePlacement(ram, "upsideDown", racks.top, 8, 6, [spatUnderRam], map).ok).toBe(true);
  });
});

describe("spatula vs other flat-lying dishes", () => {
  const racks = buildRacksForLevel(["bottom-back-right"]);

  it("blocks a spatula under a flat skillet or a flat baking sheet", () => {
    const pan = item("pan", "skillet");
    const sheet = item("sheet", "bakingSheet");
    const spat = item("spat", "utensil");
    const map = new Map([
      [pan.id, pan],
      [sheet.id, sheet],
      [spat.id, spat],
    ]);

    const panPl: GridPlacement = {
      itemId: "pan",
      rack: "bottom",
      x: 4,
      z: 4,
      orientationId: "upsideDown_S",
    };
    expect(validatePlacement(spat, "flatCrevice_EW", racks.bottom, 3, 4, [panPl], map)).toEqual({
      ok: false,
      code: "UNSTABLE_REST",
      reason: STEADY_REST,
    });

    const sheetPl: GridPlacement = {
      itemId: "sheet",
      rack: "bottom",
      x: 1,
      z: 2,
      orientationId: "flat_EW",
    };
    expect(validatePlacement(spat, "flatCrevice_NS", racks.bottom, 3, 3, [sheetPl], map)).toEqual({
      ok: false,
      code: "UNSTABLE_REST",
      reason: STEADY_REST,
    });
  });
});

describe("every spatula level still has a legal spatula home", () => {
  it("covers Levels 1, 2, 4, and 5", () => {
    const spatulaLevels = GRID_LEVELS.filter((level) =>
      level.items.some((it) => it.archetype === "utensil"),
    );
    expect(spatulaLevels.map((l) => l.id)).toEqual([
      "sunday-basics",
      "clearance-check",
      "baking-sheet-trap",
      "thanksgiving-boss",
    ]);
  });

  it("keeps each spatula-level optimum witness legal and never rests a spatula on a plate or solid dish", () => {
    const spatulaLevels = GRID_LEVELS.filter((level) =>
      level.items.some((it) => it.archetype === "utensil"),
    );
    for (const level of spatulaLevels) {
      const optimum = (levelOptima as Record<string, LevelOptimum>)[level.id];
      const racks = buildRacksForLevel(level.foldedProngBanks);
      const itemMap = new Map(level.items.map((it) => [it.id, it]));
      const committed: GridPlacement[] = [];
      const ordered = [...optimum.witness].sort((a, b) => (a.hostItemId ? 1 : 0) - (b.hostItemId ? 1 : 0));
      for (const pl of ordered) {
        const it = itemMap.get(pl.itemId)!;
        const res = validatePlacement(it, pl.orientationId, racks[pl.rack], pl.x, pl.z, committed, itemMap);
        expect(res.ok, `${level.id} ${pl.itemId}: ${JSON.stringify(res)}`).toBe(true);
        committed.push(pl);
      }

      const spat = optimum.witness.find((p) => itemMap.get(p.itemId)?.archetype === "utensil");
      expect(spat, `${level.id} witness missing spatula`).toBeDefined();
      if (!spat) continue;
      const spatFp = getFootprint("utensil", spat.orientationId);
      const spatCells = new Set(spatFp.cells.map((c) => `${spat.x + c.dx},${spat.z + c.dz}`));
      for (const other of optimum.witness) {
        if (other.itemId === spat.itemId || other.rack !== spat.rack) continue;
        const otherItem = itemMap.get(other.itemId)!;
        const otherFp = getFootprint(otherItem.archetype, other.orientationId);
        const overlaps = otherFp.cells.some((c) => spatCells.has(`${other.x + c.dx},${other.z + c.dz}`));
        if (!overlaps) continue;
        expect(
          canRestOnFlatUtensil(otherFp),
          `${level.id} spatula overlaps ${otherItem.archetype} (${other.orientationId})`,
        ).toBe(true);
      }
    }
  });
});
