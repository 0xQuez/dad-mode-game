import { describe, expect, it } from "vitest";
import { DISHWASHER, Load } from "../index";

describe("solid rack prongs", () => {
  it("marks physical prong voxels on both racks from DISHWASHER.prongs", () => {
    const load = new Load([]);
    const g = load.grid;
    let count = 0;
    for (const v of g.prongs) count += v;
    expect(count).toBeGreaterThan(0);

    // Every configured prong occupies at least one voxel at its rack floor
    for (const prong of DISHWASHER.prongs) {
      const [gx, gz] = g.columnAt(prong.x, prong.z);
      const rack = DISHWASHER.racks[prong.rack];
      const gy = Math.ceil((rack.floorY - g.origin[1]) / g.s);
      expect(g.prongs[g.idx(gx, gy, gz)]).toBe(1);
    }
  });

  it("rejects an upright (mouth-up) bowl placed over a bottom-rack prong without floating it", () => {
    const load = new Load([{ id: "bowl", archetype: "bowl" }]);
    // Bottom-rack front-right prongs sit at x = 9.875, 14.875 and z = 4.375, 10.625, 16.875, 23.125
    const overProng = load.preview({ itemId: "bowl", orientation: "mouthUp", rack: "bottom", x: 9, z: 10 });
    expect(overProng.ok).toBe(false);
    expect(overProng.reason).toBe("prongCollision");
    expect(overProng.message).toMatch(/prong/i);
  });

  it("accepts a mouth-up bowl placed in the open area clear of prongs at the rack floor", () => {
    const load = new Load([{ id: "bowl", archetype: "bowl" }]);
    const clear = load.place({ itemId: "bowl", orientation: "mouthUp", rack: "bottom", x: -8, z: -4 });
    expect(clear.ok).toBe(true);
    const floorGy = Math.ceil((DISHWASHER.racks.bottom.floorY - load.grid.origin[1]) / load.grid.s);
    expect(clear.anchor![1]).toBe(floorGy);
  });

  it("allows a standing plate between top-rack prong rows and rejects it on a prong row", () => {
    const load = new Load([{ id: "p1", archetype: "dinnerPlate" }]);
    // Top-rack left plate-tine rows are at z = -14.375, -8.125, -1.875, +4.375, ...
    const between = load.preview({ itemId: "p1", orientation: "upright", rack: "top", x: -14, z: -5 });
    expect(between.ok).toBe(true);

    const onProng = load.preview({ itemId: "p1", orientation: "upright", rack: "top", x: -14, z: -8.125 });
    expect(onProng.ok).toBe(false);
    expect(onProng.reason).toBe("prongCollision");
  });

  it("allows a mug between top-rack cup-lane prongs and rejects it on a prong", () => {
    const load = new Load([{ id: "m1", archetype: "mug" }]);
    // Top-rack right cup rails sit at x = 6.125, 18.625 and z = -14.375, -4.375, +5.625, +15.625
    const between = load.preview({ itemId: "m1", orientation: "upsideDown", rack: "top", x: 12, z: 1 });
    expect(between.ok).toBe(true);

    // An upright mug has a solid base at the floor, so placing it over a prong is rejected
    const uprightOnProng = load.preview({ itemId: "m1", orientation: "upright", rack: "top", x: 6.125, z: 5.625 });
    expect(uprightOnProng.ok).toBe(false);
    expect(uprightOnProng.reason).toBe("prongCollision");

    // An upside-down mug whose rim hits a prong is also rejected
    const rimOnProng = load.preview({ itemId: "m1", orientation: "upsideDown", rack: "top", x: 10.0, z: 5.625 });
    expect(rimOnProng.ok).toBe(false);
    expect(rimOnProng.reason).toBe("prongCollision");
  });
});

describe("solid silverware basket", () => {
  it("marks basket voxels directly from DISHWASHER.basket", () => {
    const load = new Load([]);
    const g = load.grid;
    const b = DISHWASHER.basket;
    let count = 0;
    for (const v of g.basket) count += v;
    expect(count).toBeGreaterThan(0);

    const [gx, gz] = g.columnAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
    const gy = Math.ceil((b.floorY - g.origin[1]) / g.s);
    expect(g.basket[g.idx(gx, gy, gz)]).toBe(1);
  });

  it("rejects a bowl on edge that overlaps the silverware basket and does not float it on top", () => {
    const load = new Load([{ id: "bowl", archetype: "bowl" }]);
    // Basket starts at x = 17.5 on the bottom rack; a bowl on edge at x = 16 overlaps it.
    const hit = load.preview({ itemId: "bowl", orientation: "side", rack: "bottom", x: 16, z: 0 });
    expect(hit.ok).toBe(false);
    expect(hit.reason).toBe("basketCollision");
    expect(hit.message).toMatch(/silverware basket/i);

    // Placing directly over the basket (inside rack bounds) must also fail rather than floating on top of it
    const load2 = new Load([{ id: "r1", archetype: "ramekin" }]);
    const over = load2.preview({ itemId: "r1", orientation: "upright", rack: "bottom", x: 21.5, z: 0 });
    expect(over.ok).toBe(false);
    expect(over.reason).toBe("basketCollision");
  });

  it("still allows silverware to be placed inside the silverware basket", () => {
    const load = new Load([{ id: "f1", archetype: "silverware" }]);
    const ok = load.place({ itemId: "f1", orientation: "flat", rack: "bottom", x: 21.5, z: 0 });
    expect(ok.ok).toBe(true);
  });
});
