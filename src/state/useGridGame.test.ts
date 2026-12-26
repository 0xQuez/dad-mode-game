import { describe, expect, it } from "vitest";
import {
  GRID_LEVELS,
  buildRacksForLevel,
  validAnchorsFor,
} from "../engine/grid/index.ts";
import {
  initOrientations,
  nextOrientationId,
  nextSelectedAfterPlacement,
  resolveTapAnchor,
} from "./useGridGame.ts";

describe("useGridGame helpers", () => {
  const level1 = GRID_LEVELS[0];
  const racks = buildRacksForLevel(level1.foldedProngBanks);
  const itemMap = new Map(level1.items.map((it) => [it.id, it]));

  it("initializes default orientations for all Level 1 items", () => {
    const orients = initOrientations(level1);
    expect(Object.keys(orients)).toHaveLength(6);
    expect(orients.pot).toBe("upsideDown_S");
    expect(orients.bowl).toBe("upsideDown");
    expect(orients.s1).toBe("upright_EW");
    expect(orients.spat).toBe("flatCrevice_NS");
  });

  it("cycles allowed orientations for multi-pose dishes and stays constant for single-pose", () => {
    expect(nextOrientationId("smallPlate", "upright_EW")).toBe("upright_NS");
    expect(nextOrientationId("smallPlate", "upright_NS")).toBe("upright_EW");
    expect(nextOrientationId("bowl", "upsideDown")).toBe("upsideDown");
    expect(nextOrientationId("saucepan", "upsideDown_S")).toBe("upsideDown_E");
  });

  it("resolves a tap anywhere inside a valid dish footprint to its covering anchor", () => {
    const s1 = itemMap.get("s1")!;
    const anchors = validAnchorsFor(s1, "upright_EW", racks.top, [], itemMap);
    // Anchor (2, 2) covers cells (2,2), (3,2), (4,2), (5,2) in the open bay between x=1 and x=5.
    const resolved = resolveTapAnchor(3, 2, s1, "upright_EW", anchors);
    expect(resolved).not.toBeNull();
    expect(resolved!.z).toBe(2);
  });

  it("prefers nesting anchor when tapping inside a placed saucepan cavity", () => {
    const bowl = itemMap.get("bowl")!;
    const existing = [
      { itemId: "pot", rack: "bottom" as const, x: 8, z: 2, orientationId: "upsideDown_S" },
    ];
    const anchors = validAnchorsFor(bowl, "upsideDown", racks.bottom, existing, itemMap);
    // Center of saucepan at (3, 4) should resolve to hostItemId === "pot"
    const resolved = resolveTapAnchor(8, 2, bowl, "upsideDown", anchors);
    expect(resolved).not.toBeNull();
    expect(resolved!.hostItemId).toBe("pot");
    expect(resolved!.x).toBe(8);
    expect(resolved!.z).toBe(2);
  });

  it("returns null when tapping an invalid cell like top rack for saucepan", () => {
    const pot = itemMap.get("pot")!;
    const anchors = validAnchorsFor(pot, "upsideDown_S", racks.top, [], itemMap);
    expect(anchors).toHaveLength(0);
    expect(resolveTapAnchor(5, 5, pot, "upsideDown_S", anchors)).toBeNull();
  });
});

describe("nextSelectedAfterPlacement (no auto-select rule)", () => {
  it("never auto-selects another dish after placing a multi-count plate or single-count dish", () => {
    const plates = GRID_LEVELS[0].items.filter((i) => i.archetype === "smallPlate");
    const nonPlates = GRID_LEVELS[0].items.filter((i) => i.archetype !== "smallPlate");
    expect(plates.length).toBe(3);

    expect(nextSelectedAfterPlacement(plates[0], [...nonPlates, plates[1], plates[2]])).toBeNull();
    expect(nextSelectedAfterPlacement(plates[1], [...nonPlates, plates[2]])).toBeNull();
    expect(nextSelectedAfterPlacement(plates[2], nonPlates)).toBeNull();

    const pan = GRID_LEVELS[0].items.find((i) => i.archetype === "saucepan")!;
    const rest = GRID_LEVELS[0].items.filter((i) => i.id !== pan.id);
    expect(nextSelectedAfterPlacement(pan, rest)).toBeNull();
  });
});


describe("hold-and-drag state helpers", () => {
  it("separates a tap from a drag using the 7px movement threshold", async () => {
    const { DRAG_THRESHOLD_PX, exceededDragThreshold } = await import("./useGridGame.ts");
    expect(DRAG_THRESHOLD_PX).toBe(7);
    expect(exceededDragThreshold(100, 100, 104, 103)).toBe(false); // 5 px < 7 px -> tap
    expect(exceededDragThreshold(100, 100, 107, 100)).toBe(true);  // 7 px -> drag
    expect(exceededDragThreshold(100, 100, 105, 105)).toBe(true);  // ~7.07 px -> drag
  });

  it("removes a dragged host together with any nested guests (so snap-back restores both)", async () => {
    const { removeWithNestedGuests } = await import("./useGridGame.ts");
    const placements = [
      { itemId: "pot", rack: "bottom" as const, x: 8, z: 2, orientationId: "upsideDown_S" },
      { itemId: "bowl", rack: "bottom" as const, x: 8, z: 2, orientationId: "upsideDown", hostItemId: "pot" },
      { itemId: "s1", rack: "top" as const, x: 1, z: 2, orientationId: "upright_EW" },
    ];
    const remaining = removeWithNestedGuests(placements, "pot");
    expect(remaining.map((p) => p.itemId)).toEqual(["s1"]);
  });

  it("resolves live invalid-drop reason pills while dragging over blocked cells", async () => {
    const { resolveLiveDragReason } = await import("./useGridGame.ts");
    const { GRID_LEVELS, buildRacksForLevel, validAnchorsFor } = await import("../engine/grid/index.ts");
    const l1 = GRID_LEVELS[0];
    const racks = buildRacksForLevel(l1.foldedProngBanks);
    const itemMap = new Map(l1.items.map((i) => [i.id, i]));
    const pot = itemMap.get("pot")!;

    // Saucepan dragged over the top rack -> live "Bottom rack only" pill
    const topAnchors = validAnchorsFor(pot, "upsideDown_S", racks.top, [], itemMap);
    const reason = resolveLiveDragReason(pot, "upsideDown_S", racks.top, { x: 4, z: 4 }, [], itemMap, topAnchors);
    expect(reason).toEqual({ code: "WRONG_RACK", reason: "Bottom rack only" });

    // Valid cell on bottom rack -> null (no error pill)
    const botAnchors = validAnchorsFor(pot, "upsideDown_S", racks.bottom, [], itemMap);
    const valid = resolveLiveDragReason(pot, "upsideDown_S", racks.bottom, { x: 8, z: 2 }, [], itemMap, botAnchors);
    expect(valid).toBeNull();
  });

  it("uses a high-contrast cream/mustard ghost treatment distinct from the green valid grid", async () => {
    const { GHOST_STYLE } = await import("../scene/GridDishMesh.tsx");
    expect(GHOST_STYLE.valid.padFill).toBe("#FFFDF5");
    expect(GHOST_STYLE.valid.padOutline).toBe("#F2B33D");
    expect(GHOST_STYLE.valid.meshFill).toBe("#FFF8E3");
    expect(GHOST_STYLE.invalid.padOutline).toBe("#EA5B45");
  });
});


describe("pickTapPlaceAnchor (tap-to-place hop out)", () => {
  it("defaults to front-facing upright_EW across the center prong lines on top rack (stacking front-to-back) and still allows upright_NS along prongs", async () => {
    const { pickTapPlaceAnchor, isProngSupportedPlacement } = await import("./useGridGame.ts");
    const l1 = GRID_LEVELS[0];
    const racks = buildRacksForLevel(l1.foldedProngBanks);
    const itemMap = new Map(l1.items.map((i) => [i.id, i]));
    const s1 = itemMap.get("s1")!;
    const s2 = itemMap.get("s2")!;
    const s3 = itemMap.get("s3")!;

    // Tap-place 3 small plates (5 units wide) -> all 3 face front (upright_EW) centered on col 6 (x=4 -> cols 4..8) in a row (z=1,2,3)
    const p1 = pickTapPlaceAnchor(s1, "upright_EW", racks.top, [], itemMap);
    expect(p1).not.toBeNull();
    expect(p1!.orientationId).toBe("upright_EW");
    expect(p1!.anchor.x).toBe(4); // cols 4..8, exact center col 6 between x=5 and x=6
    expect(p1!.anchor.z).toBe(1);
    expect(isProngSupportedPlacement("smallPlate", p1!.orientationId, p1!.anchor.x, p1!.anchor.z, racks.top)).toBe(true);

    const committed1 = [{ itemId: s1.id, rack: "top" as const, x: p1!.anchor.x, z: p1!.anchor.z, orientationId: p1!.orientationId }];
    const p2 = pickTapPlaceAnchor(s2, "upright_EW", racks.top, committed1, itemMap);
    expect(p2!.anchor.x).toBe(4);
    expect(p2!.anchor.z).toBe(2);

    const committed2 = [...committed1, { itemId: s2.id, rack: "top" as const, x: p2!.anchor.x, z: p2!.anchor.z, orientationId: p2!.orientationId }];
    const p3 = pickTapPlaceAnchor(s3, "upright_EW", racks.top, committed2, itemMap);
    expect(p3!.anchor.x).toBe(4);
    expect(p3!.anchor.z).toBe(3);

    // Sideways upright_NS along the center lane (col 6) is still allowed and prong-supported
    const anchorsNS = validAnchorsFor(s1, "upright_NS", racks.top, [], itemMap);
    expect(anchorsNS.some((a) => a.x === 6 && a.z === 2)).toBe(true);
    expect(isProngSupportedPlacement("smallPlate", "upright_NS", 6, 2, racks.top)).toBe(true);

    // Bottom rack also prefers front-facing upright_EW
    const botPick = pickTapPlaceAnchor(s1, "upright_NS", racks.bottom, [], itemMap);
    expect(botPick).not.toBeNull();
    expect(botPick!.orientationId).toBe("upright_EW");
    expect(isProngSupportedPlacement("smallPlate", botPick!.orientationId, botPick!.anchor.x, botPick!.anchor.z, racks.bottom)).toBe(true);
  });

  it("returns null when tapping a bottom-only saucepan while viewing the top rack, and finds the folded bay on bottom", async () => {
    const { pickTapPlaceAnchor } = await import("./useGridGame.ts");
    const l1 = GRID_LEVELS[0];
    const racks = buildRacksForLevel(l1.foldedProngBanks);
    const itemMap = new Map(l1.items.map((i) => [i.id, i]));
    const pot = itemMap.get("pot")!;

    expect(pickTapPlaceAnchor(pot, "upsideDown_S", racks.top, [], itemMap)).toBeNull();

    const botPick = pickTapPlaceAnchor(pot, "upsideDown_S", racks.bottom, [], itemMap);
    expect(botPick).not.toBeNull();
    expect(botPick!.orientationId).toBe("upsideDown_S");
  });
});
