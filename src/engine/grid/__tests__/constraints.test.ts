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

  it("enforces prong border clipping and respects fixed per-level folded prong banks", () => {
    const bowl = item("b1", "bowl");
    const map = new Map([[bowl.id, bowl]]);

    // With bottom-back-right active, a 5-cell '+' bowl straddling z=2..4 at x=8 clips prongs
    const racksActive = buildRacksForLevel([]);
    const clipped = validatePlacement(bowl, "upsideDown", racksActive.bottom, 8, 2, [], map);
    expect(clipped).toEqual({ ok: false, code: "PRONG_CLIP", reason: "Clips prong" });

    // With bottom-back-right folded in level data, the exact same spot is legal
    const racksFolded = buildRacksForLevel(["bottom-back-right"]);
    const allowed = validatePlacement(bowl, "upsideDown", racksFolded.bottom, 8, 2, [], map);
    expect(allowed.ok).toBe(true);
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
    // Upright EW plate straddling x=1 (cols 0..3) clips the left prong line
    expect(validatePlacement(plate, "upright_EW", racks.top, 0, 2, [], map)).toEqual({
      ok: false,
      code: "PRONG_CLIP",
      reason: "Clips prong",
    });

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
});
