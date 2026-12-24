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
    // Anchor (1, 2) covers cells (1,2), (2,2), (3,2), (4,2). Tapping (3,2) should snap cleanly.
    const resolved = resolveTapAnchor(3, 2, s1, "upright_EW", anchors);
    expect(resolved).not.toBeNull();
    expect(resolved!.z).toBe(2);
  });

  it("prefers nesting anchor when tapping inside a placed saucepan cavity", () => {
    const bowl = itemMap.get("bowl")!;
    const existing = [
      { itemId: "pot", rack: "bottom" as const, x: 3, z: 4, orientationId: "upsideDown_S" },
    ];
    const anchors = validAnchorsFor(bowl, "upsideDown", racks.bottom, existing, itemMap);
    // Center of saucepan at (3, 4) should resolve to hostItemId === "pot"
    const resolved = resolveTapAnchor(3, 4, bowl, "upsideDown", anchors);
    expect(resolved).not.toBeNull();
    expect(resolved!.hostItemId).toBe("pot");
    expect(resolved!.x).toBe(3);
    expect(resolved!.z).toBe(4);
  });

  it("returns null when tapping an invalid cell like top rack for saucepan", () => {
    const pot = itemMap.get("pot")!;
    const anchors = validAnchorsFor(pot, "upsideDown_S", racks.top, [], itemMap);
    expect(anchors).toHaveLength(0);
    expect(resolveTapAnchor(5, 5, pot, "upsideDown_S", anchors)).toBeNull();
  });
});

describe("nextSelectedAfterPlacement (Christian playtest rule)", () => {
  it("keeps the same plate type selected through plates 1 -> 2 -> 3, then selects null", () => {
    const plates = GRID_LEVELS[0].items.filter((i) => i.archetype === "smallPlate");
    const nonPlates = GRID_LEVELS[0].items.filter((i) => i.archetype !== "smallPlate");
    expect(plates.length).toBe(3);

    const after1 = nextSelectedAfterPlacement(plates[0], [...nonPlates, plates[1], plates[2]]);
    expect(after1).toBe(plates[1].id);

    const after2 = nextSelectedAfterPlacement(plates[1], [...nonPlates, plates[2]]);
    expect(after2).toBe(plates[2].id);

    const after3 = nextSelectedAfterPlacement(plates[2], nonPlates);
    expect(after3).toBeNull();
  });

  it("selects null after placing a single-count dish like the saucepan", () => {
    const pan = GRID_LEVELS[0].items.find((i) => i.archetype === "saucepan")!;
    const rest = GRID_LEVELS[0].items.filter((i) => i.id !== pan.id);
    expect(nextSelectedAfterPlacement(pan, rest)).toBeNull();
  });
});
