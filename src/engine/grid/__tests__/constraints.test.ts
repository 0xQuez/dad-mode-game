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

  it("allows upright small plates in 1-unit lanes between active top-rack prong borders", () => {
    const racks = buildRacksForLevel(["bottom-back-right"]);
    const plate = item("s1", "smallPlate");
    const map = new Map([[plate.id, plate]]);
    // Row z=2 spans x=1..4, parallel to z-border prongs (never crosses a prong border)
    const ok = validatePlacement(plate, "upright_EW", racks.top, 1, 2, [], map);
    expect(ok.ok).toBe(true);
    // Perpendicular NS plate crossing z=2..5 at x=2 clips the z-border prongs
    const bad = validatePlacement(plate, "upright_NS", racks.top, 2, 2, [], map);
    expect(bad).toEqual({ ok: false, code: "PRONG_CLIP", reason: "Clips prong" });
  });

  it("blocks spray-arm violations immediately on drop with reason pill", () => {
    // Custom bottom rack with a lower spray-wand clearance to test a 25cm sideways skillet
    const racks = buildRacksForLevel(["bottom-back-right"]);
    const tightRack = {
      ...racks.bottom,
      sprayWand: { ...racks.bottom.sprayWand!, maxHeightCm: 20.0 },
    };
    const skillet = item("pan", "skillet");
    const map = new Map([[skillet.id, skillet]]);
    const res = validatePlacement(skillet, "sideLeft", tightRack, 4, 2, [], map);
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
