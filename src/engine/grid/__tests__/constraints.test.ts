import { computeDishSeatYCm } from "../validate.ts";
import { getFootprint } from "../footprints.ts";
import { describe, expect, it } from "vitest";
import { buildRacksForLevel } from "../rackGrid.ts";
import { validatePlacement, validAnchorsFor } from "../validate.ts";
import type { DishItem, GridPlacement } from "../types.ts";

const item = (id: string, archetype: DishItem["archetype"], variantId = "default"): DishItem => ({
  id,
  archetype,
  variantId,
  label: id,
});

describe("grid constraint checks", () => {
  it("rejects out-of-bounds placements", () => {
    const racks = buildRacksForLevel(["bottom-back-right"]);
    const plate = item("s1", "smallPlate");
    const map = new Map([[plate.id, plate]]);
    const res = validatePlacement(plate, "upright_EW", racks.top, 11, 0, [], map);
    expect(res).toEqual({ ok: false, code: "OUT_OF_BOUNDS", reason: "Outside rack walls" });
  });

  it("rejects dinner plates on the top rack with a clear reason pill", () => {
    const racks = buildRacksForLevel();
    const dp = item("d1", "dinnerPlate");
    const map = new Map([[dp.id, dp]]);
    const res = validatePlacement(dp, "upright_EW", racks.top, 1, 2, [], map);
    expect(res).toEqual({ ok: false, code: "WRONG_RACK", reason: "Bottom rack only" });
  });

  it("allows hollow items (upside-down bowl & deep saucepan) over active bottom prongs with physical lift clearance", () => {
    const bowl = item("b1", "bowl");
    const pot = item("pot", "saucepan");
    const map = new Map([[bowl.id, bowl], [pot.id, pot]]);

    // Full pronged bottom rack (no folded banks): upside-down bowl sits over 4 prongs (lifted 1.0 cm)
    const racksActive = buildRacksForLevel([]);
    expect(validatePlacement(bowl, "upsideDown", racksActive.bottom, 8, 2, [], map).ok).toBe(true);
    expect(validatePlacement(bowl, "upsideDown", racksActive.bottom, 3, 7, [], map).ok).toBe(true);

    // Deep saucepan (8.2 cm inner hollow >= 5.2 cm prong height) fits over pronged bottom rack areas too!
    expect(validatePlacement(pot, "upsideDown_S", racksActive.bottom, 3, 3, [], map).ok).toBe(true);
    expect(validatePlacement(pot, "upsideDown_S", racksActive.bottom, 8, 2, [], map).ok).toBe(true);

    // Folded prong banks still cleanly remove their bank's prongEdges from the rack spec
    const racksFolded = buildRacksForLevel(["bottom-back-right"]);
    expect(racksFolded.bottom.prongEdges.some((e) => e.bankId === "bottom-back-right")).toBe(false);
    expect(racksActive.bottom.prongEdges.some((e) => e.bankId === "bottom-back-right")).toBe(true);
  });

  it("has 4 traditional front-to-back prong lines on the top rack (cols 1|2, 5|6, 6|7, 10|11) and full grid on bottom", () => {
    const racks = buildRacksForLevel(["bottom-back-right"]);
    const topXs = Array.from(new Set(racks.top.prongEdges.map((e) => e.x))).sort((a, b) => a - b);
    expect(topXs).toEqual([1, 5, 6, 10]);
    expect(racks.top.prongEdges.every((e) => e.axis === "x")).toBe(true);

    // Upright NS plate fits in any column lane (including center col 6 between x=5 and x=6)
    const plate = item("s1", "smallPlate");
    const map = new Map([[plate.id, plate]]);
    expect(validatePlacement(plate, "upright_NS", racks.top, 6, 2, [], map).ok).toBe(true);
    // Upright EW plate fits cleanly inside the 4-col bay (cols 2..5) between x=1 and x=5
    expect(validatePlacement(plate, "upright_EW", racks.top, 2, 2, [], map).ok).toBe(true);
    // Front-facing 5-unit upright_EW plate at x=4 spans cols 4..8 -> exact center is col 6 (middle of 13-col rack, between x=5 & x=6)
    expect(validatePlacement(plate, "upright_EW", racks.top, 4, 2, [], map).ok).toBe(true);
    expect(validatePlacement(plate, "upright_EW", racks.top, 0, 2, [], map).ok).toBe(true);

    // Upside-down hollow bowl can also rest over top-rack prongs (lifted 1.0 cm so prongs sit inside hollow)
    const bowl = item("b1", "bowl");
    const bowlMap = new Map([[bowl.id, bowl]]);
    expect(validatePlacement(bowl, "upsideDown", racks.top, 5, 3, [], bowlMap).ok).toBe(true);

    // Bottom rack (unfolded) covers all non-basket columns 0..10
    const allBottom = buildRacksForLevel([]);
    const botXs = Array.from(new Set(allBottom.bottom.prongEdges.map((e) => e.x))).sort((a, b) => a - b);
    expect(botXs).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("blocks spray-arm violations immediately on drop with reason pill", () => {
    // Custom bottom rack with a lower spray-wand clearance to test a 25cm sideways skillet
    const racks = buildRacksForLevel(["bottom-back-right", "bottom-front-right"]);
    const tightRack = {
      ...racks.bottom,
      sprayWand: { ...racks.bottom.sprayWand!, maxHeightCm: 20.0 },
    };
    const skillet = item("pan", "skillet");
    const map = new Map([[skillet.id, skillet]]);
    const res = validatePlacement(skillet, "sideLeft", tightRack, 8, 2, [], map);
    expect(res).toEqual({ ok: false, code: "SPRAY_ARM_BLOCKED", reason: "Blocks the spray arm" });
  });

  it("enforces top-rack ceiling height", () => {
    const racks = buildRacksForLevel();
    const lowTop = { ...racks.top, ceilingCm: 10.0 };
    const glass = item("g1", "tallGlass"); // 14 cm tall
    const map = new Map([[glass.id, glass]]);
    const res = validatePlacement(glass, "upsideDown", lowTop, 7, 2, [], map);
    expect(res).toEqual({ ok: false, code: "TOO_TALL", reason: "Too tall" });
  });

  it("enforces upright silverware inside basket cells only and reserves basket from other dishes", () => {
    const racks = buildRacksForLevel();
    const fork = item("f1", "silverware");
    const ramekin = item("r1", "ramekin");
    const map = new Map([
      [fork.id, fork],
      [ramekin.id, ramekin],
    ]);

    expect(validatePlacement(fork, "uprightBasket", racks.bottom, 11, 3, [], map).ok).toBe(true);
    expect(validatePlacement(fork, "uprightBasket", racks.bottom, 2, 3, [], map)).toEqual({
      ok: false,
      code: "BASKET_REQUIRED",
      reason: "Silverware basket only",
    });
    expect(validatePlacement(ramekin, "upsideDown", racks.bottom, 11, 3, [], map)).toEqual({
      ok: false,
      code: "BASKET_RESERVED",
      reason: "Basket is for silverware",
    });
  });

  it("computes validAnchorsFor for glowing-slot UI highlights", () => {
    const racks = buildRacksForLevel(["bottom-back-right"]);
    const fork = item("f1", "silverware");
    const map = new Map([[fork.id, fork]]);
    // Basket is cols 11..12, rows 1..10 -> exactly 20 valid anchors
    const anchors = validAnchorsFor(fork, "uprightBasket", racks.bottom, [], map);
    expect(anchors).toHaveLength(20);

    // Placing one fork leaves 19 valid anchors
    const placed: GridPlacement[] = [
      { itemId: "f2", rack: "bottom", x: 11, z: 1, orientationId: "uprightBasket" },
    ];
    map.set("f2", item("f2", "silverware"));
    expect(validAnchorsFor(fork, "uprightBasket", racks.bottom, placed, map)).toHaveLength(19);
  });

  it("centers 5-unit front-facing plates symmetrically on col 6 (middle of the 13-col rack, between center prong lines)", () => {
    const racks = buildRacksForLevel([]);
    const sp = item("s1", "smallPlate");
    const dp = item("d1", "dinnerPlate");
    const map = new Map([[sp.id, sp], [dp.id, dp]]);

    // Small plate (5 units wide) at x=4 spans cols 4,5,6,7,8 -> exact midpoint is col 6
    const spFp = getFootprint("smallPlate", "upright_EW");
    const spCols = spFp.cells.map((c) => 4 + c.dx);
    expect(spCols).toEqual([4, 5, 6, 7, 8]);
    expect((Math.min(...spCols) + Math.max(...spCols)) / 2).toBe(6);
    expect(validatePlacement(sp, "upright_EW", racks.top, 4, 1, [], map).ok).toBe(true);
    expect(validatePlacement(sp, "upright_EW", racks.bottom, 4, 1, [], map).ok).toBe(true);

    // Dinner plate (already 5 units wide) at x=4 also centers on col 6 on bottom rack
    const dpFp = getFootprint("dinnerPlate", "upright_EW");
    const dpCols = dpFp.cells.map((c) => 4 + c.dx);
    expect(dpCols).toEqual([4, 5, 6, 7, 8]);
    expect((Math.min(...dpCols) + Math.max(...dpCols)) / 2).toBe(6);
    expect(validatePlacement(dp, "upright_EW", racks.bottom, 4, 1, [], map).ok).toBe(true);
  });

  it("allows dishes (bowl, tall glass) to stack on top of a flat thin spatula when total height fits rack clearance", () => {
    const racks = buildRacksForLevel([]);
    const spat = item("spat", "utensil");
    const bowl = item("b1", "bowl");
    const glass = item("g1", "tallGlass");
    const map = new Map([[spat.id, spat], [bowl.id, bowl], [glass.id, glass]]);

    const spatPlaced = [{ itemId: "spat", rack: "top" as const, x: 2, z: 6, orientationId: "flatCrevice_NS" }];
    // Bowl (5.2 cm) over flat spatula (1.5 cm) -> total 6.7 cm <= 24.0 cm top ceiling
    const bowlOverSpat = validatePlacement(bowl, "upsideDown", racks.top, 2, 7, spatPlaced, map);
    expect(bowlOverSpat.ok).toBe(true);
    const bowlFp = getFootprint("bowl", "upsideDown");
    expect(computeDishSeatYCm(bowlFp, 2, 7, racks.top, spatPlaced, map, bowl.id)).toBe(1.5);

    // Order-independent: sliding spatula underneath an already-placed bowl also succeeds
    const bowlPlaced = [{ itemId: "b1", rack: "top" as const, x: 2, z: 7, orientationId: "upsideDown" }];
    expect(validatePlacement(spat, "flatCrevice_NS", racks.top, 2, 6, bowlPlaced, map).ok).toBe(true);

    // Tall glass (14.0 cm) over flat spatula (1.5 cm) -> total 15.5 cm <= 24.0 cm top ceiling
    const glassOverSpat = validatePlacement(glass, "upsideDown", racks.top, 2, 6, spatPlaced, map);
    expect(glassOverSpat.ok).toBe(true);
    const glassFp = getFootprint("tallGlass", "upsideDown");
    expect(computeDishSeatYCm(glassFp, 2, 6, racks.top, spatPlaced, map, glass.id)).toBe(1.5);
  });

  it("forbids stacking identical bowls on top of each other (water cannot reach the upper bowl)", () => {
    const racks = buildRacksForLevel([]);
    const b1 = item("b1", "bowl");
    const b2 = item("b2", "bowl");
    const map = new Map([[b1.id, b1], [b2.id, b2]]);
    const existing = [{ itemId: "b1", rack: "top" as const, x: 3, z: 3, orientationId: "upsideDown" }];
    const res = validatePlacement(b2, "upsideDown", racks.top, 3, 3, existing, map);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("OVERLAP");
  });
});
