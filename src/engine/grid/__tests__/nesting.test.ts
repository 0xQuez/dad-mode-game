import { describe, expect, it } from "vitest";
import { buildRacksForLevel } from "../rackGrid.ts";
import { FOOTPRINTS } from "../footprints.ts";
import { validatePlacement, validAnchorsFor } from "../validate.ts";
import type { DishItem, GridPlacement } from "../types.ts";

const item = (id: string, archetype: DishItem["archetype"]): DishItem => ({
  id,
  archetype,
  variantId: "default",
  label: id,
});

describe("grid nesting model (hollow & topPerch only, no flat stacking)", () => {
  it("never exposes a flat 'stack' cavity kind on any footprint", () => {
    for (const defs of Object.values(FOOTPRINTS)) {
      for (const fp of defs) {
        if (fp.cavity) {
          expect(["hollow", "topPerch"]).toContain(fp.cavity.kind);
        }
      }
    }
  });

  it("allows hollow nesting of a bowl inside an upside-down saucepan", () => {
    const racks = buildRacksForLevel(["bottom-back-right"]);
    const pot = item("pot", "saucepan");
    const bowl = item("bowl", "bowl");
    const map = new Map([
      [pot.id, pot],
      [bowl.id, bowl],
    ]);
    const existing: GridPlacement[] = [
      { itemId: "pot", rack: "bottom", x: 8, z: 2, orientationId: "upsideDown_S" },
    ];

    const res = validatePlacement(bowl, "upsideDown", racks.bottom, 8, 2, existing, map);
    expect(res).toEqual({ ok: true, hostItemId: "pot" });
  });

  it("prevents a spatula from also nesting inside a saucepan once a bowl occupies the '+' cavity cells", () => {
    const racks = buildRacksForLevel(["bottom-back-right"]);
    const pot = item("pot", "saucepan");
    const bowl = item("bowl", "bowl");
    const spat = item("spat", "utensil");
    const map = new Map([
      [pot.id, pot],
      [bowl.id, bowl],
      [spat.id, spat],
    ]);
    const existing: GridPlacement[] = [
      { itemId: "pot", rack: "bottom", x: 8, z: 2, orientationId: "upsideDown_S" },
      { itemId: "bowl", rack: "bottom", x: 8, z: 2, orientationId: "upsideDown", hostItemId: "pot" },
    ];

    // Any 1x3 placement inside the 3x3 cavity (x=2..4, z=3..5) must collide with bowl's '+' cross
    for (let z = 1; z <= 3; z++) {
      for (let x = 7; x <= 9; x++) {
        for (const orient of ["flatCrevice_NS", "flatCrevice_EW"]) {
          const res = validatePlacement(spat, orient, racks.bottom, x, z, existing, map);
          expect(res.ok).toBe(false);
        }
      }
    }
  });

  it("allows topPerch nesting of a ramekin on an upside-down mug", () => {
    const racks = buildRacksForLevel();
    const mug = item("m1", "mug");
    const ram = item("r1", "ramekin");
    const map = new Map([
      [mug.id, mug],
      [ram.id, ram],
    ]);
    const existing: GridPlacement[] = [
      { itemId: "m1", rack: "top", x: 7, z: 2, orientationId: "upsideDown_E" },
    ];
    const res = validatePlacement(ram, "upsideDown", racks.top, 7, 2, existing, map);
    expect(res).toEqual({ ok: true, hostItemId: "m1" });
  });

  it("rejects flat bowl-on-bowl stacking", () => {
    const racks = buildRacksForLevel(["bottom-back-right"]);
    const b1 = item("b1", "bowl");
    const b2 = item("b2", "bowl");
    const map = new Map([
      [b1.id, b1],
      [b2.id, b2],
    ]);
    const existing: GridPlacement[] = [
      { itemId: "b1", rack: "bottom", x: 8, z: 2, orientationId: "upsideDown" },
    ];
    const res = validatePlacement(b2, "upsideDown", racks.bottom, 8, 2, existing, map);
    expect(res).toEqual({ ok: false, code: "OVERLAP", reason: "Overlaps another dish" });
  });

  it("supports order-independent nesting: dropping a saucepan (host) over an already-placed bowl (guest)", () => {
    const racks = buildRacksForLevel(["bottom-back-right"]);
    const pot = item("pot", "saucepan");
    const bowl = item("bowl", "bowl");
    const map = new Map([
      [pot.id, pot],
      [bowl.id, bowl],
    ]);
    // Bowl placed FIRST on the bottom rack
    const existing: GridPlacement[] = [
      { itemId: "bowl", rack: "bottom", x: 8, z: 2, orientationId: "upsideDown" },
    ];

    // Saucepan dropped OVER the placed bowl -> valid nest adopting bowl as guest!
    const res = validatePlacement(pot, "upsideDown_S", racks.bottom, 8, 2, existing, map);
    expect(res).toEqual({ ok: true, nestedGuestIds: ["bowl"] });

    // validAnchorsFor advertises the nest anchor so the UI lights up lilac/purple
    const anchors = validAnchorsFor(pot, "upsideDown_S", racks.bottom, existing, map);
    const nestAnchor = anchors.find((a) => a.x === 8 && a.z === 2);
    expect(nestAnchor?.nestedGuestIds).toEqual(["bowl"]);
  });

  it("rejects dropping a saucepan over a bowl + spatula that cannot both fit in the 3x3 cavity", () => {
    const racks = buildRacksForLevel(["bottom-back-right"]);
    const pot = item("pot", "saucepan");
    const bowl = item("bowl", "bowl");
    const spat = item("spat", "utensil");
    const map = new Map([
      [pot.id, pot],
      [bowl.id, bowl],
      [spat.id, spat],
    ]);
    const existing: GridPlacement[] = [
      { itemId: "bowl", rack: "bottom", x: 8, z: 2, orientationId: "upsideDown" },
      // Spatula overlaps the saucepan rim outside its 3x3 cavity
      { itemId: "spat", rack: "bottom", x: 10, z: 1, orientationId: "flatCrevice_NS" },
    ];
    const res = validatePlacement(pot, "upsideDown_S", racks.bottom, 8, 2, existing, map);
    expect(res).toEqual({ ok: false, code: "OVERLAP", reason: "Overlaps another dish" });
  });
});
