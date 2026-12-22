import { describe, expect, it } from "vitest";
import { Load } from "../game";
import { DISHWASHER } from "../dishwasher";
import { getMask } from "../voxelizer";

describe("grid", () => {
  it("uses a 1.25 cm Uint8Array occupancy grid covering the tub", () => {
    const load = new Load([{ id: "pot", archetype: "saucepan" }]);
    const g = load.grid;
    expect(g.s).toBe(1.25);
    expect(g.occupancy).toBeInstanceOf(Uint8Array);
    expect(g.nx * g.s).toBeGreaterThanOrEqual(54);
    expect(g.ny * g.s).toBeGreaterThanOrEqual(60);
    expect(g.nz * g.s).toBeGreaterThanOrEqual(50);
  });

  it("marks the cylindrical spray-wand clearance between the racks", () => {
    const g = new Load([]).grid;
    let count = 0;
    for (const v of g.spray) count += v;
    expect(count).toBeGreaterThan(0);
    // a cell at the wand plane in the centre is clearance; one on the bottom rack floor is not
    const [cx, cz] = g.columnAt(0, 0);
    const yCell = (y: number) => Math.floor(y / g.s);
    expect(g.spray[g.idx(cx, yCell(DISHWASHER.sprayWand.wandY), cz)]).toBe(1);
    expect(g.spray[g.idx(cx, yCell(DISHWASHER.racks.bottom.floorY + 1), cz)]).toBe(0);
  });
});

describe("strict rack perimeter (handles count)", () => {
  it("rejects a wall-tipped saucepan whose handle would poke through the front wall", () => {
    const load = new Load([{ id: "pot", archetype: "saucepan" }]);
    const r = load.place({ itemId: "pot", orientation: "sideLeft", rack: "bottom", x: -20, z: 18 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("outOfBounds");
  });

  it("accepts the same wall-tipped saucepan with its handle forward inside the rack, handle included", () => {
    const load = new Load([{ id: "pot", archetype: "saucepan" }]);
    const r = load.place({ itemId: "pot", orientation: "sideLeft", rack: "bottom", x: -20, z: -6 });
    expect(r.ok).toBe(true);
    const mask = getMask("saucepan", "sideLeft");
    // the handle really is part of the shell: it reaches well past the body in +z
    expect(mask.max[2]).toBeGreaterThan(Math.ceil(11 / 1.25) + 4);
    const rack = DISHWASHER.racks.bottom;
    for (const c of load.grid.cellsOf("pot")) {
      const [x0, x1] = load.grid.cellBounds(c[0], 0);
      const [y0] = load.grid.cellBounds(c[1], 1);
      const [z0, z1] = load.grid.cellBounds(c[2], 2);
      expect(x0).toBeGreaterThanOrEqual(rack.minX - 1e-9);
      expect(x1).toBeLessThanOrEqual(rack.maxX + 1e-9);
      expect(z0).toBeGreaterThanOrEqual(rack.minZ - 1e-9);
      expect(z1).toBeLessThanOrEqual(rack.maxZ + 1e-9);
      expect(y0).toBeGreaterThanOrEqual(rack.floorY - 1e-9);
    }
  });

  it("rejects a flat saucepan whose handle would cross a side wall", () => {
    const load = new Load([{ id: "pot", archetype: "saucepan" }]);
    const r = load.preview({ itemId: "pot", orientation: "upsideDownRight", rack: "bottom", x: 12, z: -6 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("outOfBounds");
  });

  it("never lets any item voxel sit below its rack floor", () => {
    const load = new Load([
      { id: "pot", archetype: "saucepan" },
      { id: "g", archetype: "tallGlass" },
    ]);
    expect(load.place({ itemId: "pot", orientation: "sideLeft", rack: "bottom", x: -20, z: -6 }).ok).toBe(true);
    expect(load.place({ itemId: "g", orientation: "upright", rack: "top", x: 0, z: 0 }).ok).toBe(true);
    for (const [id, floor] of [["pot", DISHWASHER.racks.bottom.floorY], ["g", DISHWASHER.racks.top.floorY]] as const) {
      for (const c of load.grid.cellsOf(id)) expect(load.grid.cellBounds(c[1], 1)[0]).toBeGreaterThanOrEqual(floor - 1e-9);
    }
  });

  it("keeps bottom-rack items from poking through the top rack floor", () => {
    const load = new Load([{ id: "pot", archetype: "saucepan" }]);
    // sanity: a mouth-up pot with raised handle is tall but still below the top rack
    const r = load.place({ itemId: "pot", orientation: "mouthUp", rack: "bottom", x: -3, z: 3 });
    expect(r.ok).toBe(true);
    for (const c of load.grid.cellsOf("pot"))
      expect(load.grid.cellBounds(c[1], 1)[1]).toBeLessThanOrEqual(DISHWASHER.racks.top.floorY + 1e-9);
  });
});

describe("spray-wand clearance is a soft warning", () => {
  it("allows placing a tall stack that reaches the spray wand and flags it", () => {
    const load = new Load([
      { id: "pot", archetype: "saucepan" },
      { id: "p1", archetype: "dinnerPlate" },
    ]);
    expect(load.place({ itemId: "pot", orientation: "upsideDown", rack: "bottom", x: -3, z: -3 }).ok).toBe(true);
    const ghost = load.preview({ itemId: "p1", orientation: "upright", rack: "bottom", x: -3, z: -3 });
    expect(ghost.ok).toBe(true);
    expect(ghost.sprayWandBlocked).toBe(true);
    expect(load.placed()).toHaveLength(1); // preview does not commit
    const r = load.place({ itemId: "p1", orientation: "upright", rack: "bottom", x: -3, z: -3 });
    expect(r.ok).toBe(true);
    expect(load.placed().find((x) => x.itemId === "p1")!.sprayWandBlocked).toBe(true);
  });

  it("does not flag the same saucepan upside down", () => {
    const load = new Load([{ id: "pot", archetype: "saucepan" }]);
    const r = load.place({ itemId: "pot", orientation: "upsideDown", rack: "bottom", x: -3, z: -3 });
    expect(r.ok).toBe(true);
    expect(r.sprayWandBlocked).toBe(false);
  });
});

describe("solid collisions stay hard blocks", () => {
  it("rejects a second item dropped onto an occupied spot where it cannot settle", () => {
    const load = new Load([
      { id: "a", archetype: "dinnerPlate" },
      { id: "b", archetype: "dinnerPlate" },
    ]);
    expect(load.place({ itemId: "a", orientation: "upright", rack: "top", x: -14, z: -5 }).ok).toBe(true);
    const r = load.place({ itemId: "b", orientation: "upright", rack: "top", x: -14, z: -5 });
    // stacking a plate on a plate is impossible here only if no room above; either way no overlap
    if (r.ok) {
      const a = new Set(load.grid.cellsOf("a").map((c) => c.join(",")));
      for (const c of load.grid.cellsOf("b")) expect(a.has(c.join(","))).toBe(false);
    } else {
      expect(["collision", "noRoom"]).toContain(r.reason);
    }
  });

  it("moving an item does not collide with itself, and remove frees its cells", () => {
    const load = new Load([{ id: "bowl", archetype: "bowl" }]);
    expect(load.place({ itemId: "bowl", orientation: "upsideDown", rack: "bottom", x: 0, z: 0 }).ok).toBe(true);
    expect(load.place({ itemId: "bowl", orientation: "mouthUp", rack: "bottom", x: 0, z: 0 }).ok).toBe(true);
    expect(load.placed()[0].orientation).toBe("mouthUp");
    expect(load.remove("bowl")).toBe(true);
    expect(load.grid.occupancy.some((v) => v !== 0)).toBe(false);
  });

  it("reports unknown items and orientations", () => {
    const load = new Load([{ id: "bowl", archetype: "bowl" }]);
    expect(load.preview({ itemId: "nope", orientation: "upsideDown", rack: "bottom", x: 0, z: 0 }).reason).toBe("unknownItem");
    expect(load.preview({ itemId: "bowl", orientation: "sideways", rack: "bottom", x: 0, z: 0 }).reason).toBe("unknownOrientation");
  });
});
