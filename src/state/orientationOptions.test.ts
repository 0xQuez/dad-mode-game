import { describe, expect, it } from "vitest";
import { GRID_LEVELS, buildRacksForLevel, validAnchorsFor, FOOTPRINTS } from "../engine/grid/index.ts";
import type { DishItem } from "../engine/grid/index.ts";
import {
  orientationOptionsFor,
  pickIdleGhostPreview,
  shortOrientationLabel,
  previewAtAnchor,
  sentenceCase,
  placementAtAnchor,
} from "./orientationOptions.ts";

const level = (i: number) => GRID_LEVELS[i];
const mapOf = (items: readonly DishItem[]) => new Map(items.map((it) => [it.id, it]));

describe("orientation options", () => {
  it("shortens labels to the distinguishing detail", () => {
    expect(shortOrientationLabel("Upside down · Handle front")).toBe("Handle front");
    expect(shortOrientationLabel("Standing on edge · Back wall")).toBe("Back wall");
    expect(shortOrientationLabel("Lying flat")).toBe("Lying flat");
    expect(shortOrientationLabel("Upside down")).toBe("Upside down");
  });

  it("lists every orientation in ↻ order for the skillet", () => {
    const l2 = level(1);
    const racks = buildRacksForLevel(l2.foldedProngBanks);
    const skillet = l2.items.find((it) => it.archetype === "skillet")!;
    const opts = orientationOptionsFor(skillet, racks.bottom, [], mapOf(l2.items));
    expect(opts.map((o) => o.orientationId)).toEqual([
      "upsideDown_S",
      "upsideDown_E",
      "upsideDown_N",
      "upsideDown_W",
      "sideLeft",
      "sideRight",
    ]);
    expect(opts.every((o) => o.status === "ok")).toBe(true);
  });

  it("marks dinner plate orientations as wrong rack on the top rack", () => {
    const l3 = level(2);
    const racks = buildRacksForLevel(l3.foldedProngBanks);
    const plate = l3.items.find((it) => it.archetype === "dinnerPlate")!;
    const top = orientationOptionsFor(plate, racks.top, [], mapOf(l3.items));
    expect(top.every((o) => o.status === "wrongRack" && o.reason === "Bottom rack only")).toBe(true);
    const bottom = orientationOptionsFor(plate, racks.bottom, [], mapOf(l3.items));
    expect(bottom.every((o) => o.status === "ok")).toBe(true);
  });

  it("reports each orientation status consistently with the engine valid spots", () => {
    const l4 = level(3);
    const racks = buildRacksForLevel(l4.foldedProngBanks);
    const sheet = l4.items.find((it) => it.archetype === "bakingSheet")!;
    const itemMap = mapOf(l4.items);
    const opts = orientationOptionsFor(sheet, racks.bottom, [], itemMap);
    for (const o of opts) {
      const n = validAnchorsFor(sheet, o.orientationId, racks.bottom, [], itemMap).length;
      expect(o.validCount).toBe(n);
      expect(o.status).toBe(n > 0 ? "ok" : "noRoom");
    }
  });
});

describe("idle ghost preview", () => {
  it("returns a valid spot for the chosen orientation and never changes orientation", () => {
    const l4 = level(3);
    const racks = buildRacksForLevel(l4.foldedProngBanks);
    const sheet = l4.items.find((it) => it.archetype === "bakingSheet")!;
    for (const o of ["upright_EW", "upright_NS", "flat_EW"]) {
      const p = pickIdleGhostPreview(sheet, o, racks.bottom, [], mapOf(l4.items));
      expect(p.kind).not.toBe("invalid");
      const anchors = validAnchorsFor(sheet, o, racks.bottom, [], mapOf(l4.items));
      expect(anchors.some((a) => a.x === p.x && a.z === p.z)).toBe(true);
    }
  });

  it("returns a red ghost with a reason when the dish is on the wrong rack", () => {
    const l3 = level(2);
    const racks = buildRacksForLevel(l3.foldedProngBanks);
    const plate = l3.items.find((it) => it.archetype === "dinnerPlate")!;
    const p = pickIdleGhostPreview(plate, "upright_EW", racks.top, [], mapOf(l3.items));
    expect(p.kind).toBe("invalid");
    expect(p.reason).toBe("Bottom rack only");
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.z).toBeGreaterThanOrEqual(0);
  });

  it("matches tap-to-place ranking for plates: picks a prong-supported spot", () => {
    const l1 = level(0);
    const racks = buildRacksForLevel(l1.foldedProngBanks);
    const plate = l1.items.find((it) => it.archetype === "smallPlate")!;
    const p = pickIdleGhostPreview(plate, "upright_EW", racks.top, [], mapOf(l1.items));
    expect(p.kind).toBe("valid");
  });
});

describe("editing keeps the dish's anchor", () => {
  const level1 = GRID_LEVELS[0];
  const racks = buildRacksForLevel(level1.foldedProngBanks);
  const itemMap = new Map(level1.items.map((it) => [it.id, it]));
  const pot = itemMap.get("pot")!;

  it("shows every label in sentence case", () => {
    expect(sentenceCase("Handle Front")).toBe("Handle front");
    expect(shortOrientationLabel("Upside down · Handle Front")).toBe("Handle front");
    expect(shortOrientationLabel("Upside down · Handle right")).toBe("Handle right");
    for (const item of level1.items) {
      for (const o of orientationOptionsFor(item, racks.bottom, [], itemMap)) {
        expect(o.shortLabel).toBe(o.shortLabel.charAt(0).toUpperCase() + o.shortLabel.slice(1).toLowerCase());
      }
    }
  });

  it("keeps the same anchor when the orientation changes and it still fits", () => {
    const anchor = { x: 6, z: 5 };
    for (const fp of FOOTPRINTS.saucepan) {
      const p = previewAtAnchor(pot, fp.orientationId, racks.bottom, anchor, [], itemMap);
      expect([p.x, p.z]).toEqual([6, 5]);
    }
  });

  it("stays at the anchor, shown invalid, when the new orientation does not fit there", () => {
    // Anchor hard against the left wall: a handle pointing left sticks out of the rack.
    const anchor = { x: 0, z: 4 };
    const p = previewAtAnchor(pot, "upsideDown_W", racks.bottom, anchor, [], itemMap);
    expect([p.x, p.z]).toEqual([0, 4]);
    expect(p.kind).toBe("invalid");
    expect(p.reason).toBeTruthy();
    const ok = previewAtAnchor(pot, "upsideDown_S", racks.bottom, { x: 4, z: 3 }, [], itemMap);
    expect(ok.kind).not.toBe("invalid");
  });
});

describe("Set places the dish at its edit anchor", () => {
  const level1 = GRID_LEVELS[0];
  const racks = buildRacksForLevel(level1.foldedProngBanks);
  const itemMap = new Map(level1.items.map((it) => [it.id, it]));
  const pot = itemMap.get("pot")!;

  it("returns a placement exactly at the anchor in the chosen orientation", () => {
    const r = placementAtAnchor(pot, "upsideDown_S", racks.bottom, { x: 4, z: 3 }, [], itemMap);
    expect(r).not.toBeNull();
    expect(r!.placement).toMatchObject({ itemId: "pot", rack: "bottom", x: 4, z: 3, orientationId: "upsideDown_S" });
  });

  it("returns null (Set disabled) when the orientation does not fit at the anchor", () => {
    expect(placementAtAnchor(pot, "upsideDown_W", racks.bottom, { x: 0, z: 4 }, [], itemMap)).toBeNull();
  });

  it("returns null when there is no anchor", () => {
    expect(placementAtAnchor(pot, "upsideDown_S", racks.bottom, null, [], itemMap)).toBeNull();
  });

  it("returns null on the wrong rack", () => {
    const l3 = GRID_LEVELS[2];
    const r3 = buildRacksForLevel(l3.foldedProngBanks);
    const m3 = new Map(l3.items.map((it) => [it.id, it]));
    const plate = l3.items.find((it) => it.archetype === "dinnerPlate")!;
    const fp = FOOTPRINTS.dinnerPlate[0];
    expect(placementAtAnchor(plate, fp.orientationId, r3.top, { x: 4, z: 4 }, [], m3)).toBeNull();
  });
});
