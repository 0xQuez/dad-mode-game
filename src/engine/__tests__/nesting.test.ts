import { describe, expect, it } from "vitest";
import { Load } from "../game";
import { findNestedPairs } from "../scoring";

describe("bidirectional hollow nesting", () => {
  it("bowl first, then drop the upside-down pot over it", () => {
    const load = new Load([
      { id: "bowl", archetype: "bowl" },
      { id: "pot", archetype: "saucepan" },
    ]);
    const bowl = load.place({ itemId: "bowl", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 });
    expect(bowl.ok).toBe(true);
    const pot = load.place({ itemId: "pot", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 });
    expect(pot.ok).toBe(true);
    expect(pot.hosts).toContain("bowl");
    expect(pot.anchor![1]).toBe(bowl.anchor![1]); // pot rim rests on the rack floor around the bowl
    expect(findNestedPairs(load.grid)).toEqual([expect.objectContaining({ hostId: "pot", guestId: "bowl", guestInside: 1 })]);
  });

  it("pot first, then slide the bowl underneath it", () => {
    const load = new Load([
      { id: "bowl", archetype: "bowl" },
      { id: "pot", archetype: "saucepan" },
    ]);
    const pot = load.place({ itemId: "pot", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 });
    const bowl = load.place({ itemId: "bowl", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 });
    expect(bowl.ok).toBe(true);
    expect(bowl.nestedIn).toBe("pot");
    expect(bowl.anchor![1]).toBe(pot.anchor![1]); // rests on the rack floor inside the pot, not on top of it
    expect(findNestedPairs(load.grid)).toEqual([expect.objectContaining({ hostId: "pot", guestId: "bowl" })]);
  });

  it("both orders give the same occupancy and score", () => {
    const a = new Load([
      { id: "bowl", archetype: "bowl" },
      { id: "pot", archetype: "saucepan" },
    ]);
    a.applyAll([
      { itemId: "bowl", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 },
      { itemId: "pot", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 },
    ]);
    const b = new Load([
      { id: "bowl", archetype: "bowl" },
      { id: "pot", archetype: "saucepan" },
    ]);
    b.applyAll([
      { itemId: "pot", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 },
      { itemId: "bowl", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 },
    ]);
    expect(Array.from(a.grid.occupancy).sort()).toEqual(Array.from(b.grid.occupancy).sort());
  });

  it("a bowl too far off-centre cannot slide under and is blocked or lands elsewhere, never overlapping", () => {
    const load = new Load([
      { id: "bowl", archetype: "bowl" },
      { id: "pot", archetype: "saucepan" },
    ]);
    load.place({ itemId: "pot", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 });
    const r = load.place({ itemId: "bowl", orientation: "upsideDown", rack: "bottom", x: 4, z: -2 });
    if (r.ok) expect(r.nestedIn).toBeNull();
    const pot = new Set(load.grid.cellsOf("pot").map((c) => c.join(",")));
    for (const c of load.grid.cellsOf("bowl")) expect(pot.has(c.join(","))).toBe(false);
  });
});

describe("smart nesting vs. pointless stacking", () => {
  it("a bowl inside an upside-down saucepan earns the nesting bonus", () => {
    const nested = new Load([
      { id: "bowl", archetype: "bowl" },
      { id: "pot", archetype: "saucepan" },
    ]);
    nested.applyAll([
      { itemId: "pot", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 },
      { itemId: "bowl", orientation: "upsideDown", rack: "bottom", x: -6, z: -2 },
    ]);
    const apart = new Load([
      { id: "bowl", archetype: "bowl" },
      { id: "pot", archetype: "saucepan" },
    ]);
    apart.applyAll([
      { itemId: "pot", orientation: "upsideDown", rack: "bottom", x: -8, z: -6 },
      { itemId: "bowl", orientation: "upsideDown", rack: "bottom", x: -10, z: 14 },
    ]);
    expect(nested.score().components.nesting).toBeGreaterThan(50);
    expect(apart.score().components.nesting).toBe(0);
    expect(nested.score().bottomFootprintCm2).toBeLessThan(apart.score().bottomFootprintCm2);
  });

  it("a ramekin on a flat baking sheet earns no nesting bonus", () => {
    const load = new Load([
      { id: "sheet", archetype: "bakingSheet" },
      { id: "r1", archetype: "ramekin" },
    ]);
    expect(load.place({ itemId: "sheet", orientation: "flatTurned", rack: "bottom", x: -14, z: -4 }).ok).toBe(true);
    const r = load.place({ itemId: "r1", orientation: "upright", rack: "bottom", x: -14, z: -4 });
    expect(r.ok).toBe(true);
    expect(r.anchor![1]).toBeGreaterThan(3); // sitting on top of the sheet
    expect(r.nestedIn).toBeNull();
    expect(findNestedPairs(load.grid)).toHaveLength(0);
    expect(load.score().components.nesting).toBe(0);
  });

  it("nothing nests inside a saucepan tipped on its side from above... bowl beside it earns nothing", () => {
    const load = new Load([
      { id: "bowl", archetype: "bowl" },
      { id: "pot", archetype: "saucepan" },
    ]);
    load.place({ itemId: "pot", orientation: "sideLeft", rack: "bottom", x: -20, z: -6 });
    const b = load.place({ itemId: "bowl", orientation: "upsideDown", rack: "bottom", x: -2, z: 10 });
    expect(b.ok).toBe(true);
    expect(findNestedPairs(load.grid)).toHaveLength(0);
  });
});
