import { describe, expect, it } from "vitest";
import { LEVELS, Load, acceptableZones, dishSpanCm, isSmallDish } from "../index";
import type { PlacementRequest, RackId } from "../types";

const p = (itemId: string, orientation: string, x: number, z: number, rack: RackId = "bottom"): PlacementRequest => ({
  itemId,
  orientation,
  rack,
  x,
  z,
});

describe("size-aware zone scoring", () => {
  it("classifies dishes by size and category", () => {
    expect(isSmallDish("bowl")).toBe(true); // Level 1 cereal-size bowl, 16.3 cm across
    expect(isSmallDish("dinnerPlate")).toBe(false);
    const grid = Load.forLevel(LEVELS[0]).grid;
    expect(acceptableZones(grid, "bowl").sort()).toEqual(["bottomRack", "topRack"]);
    expect(acceptableZones(grid, "mug").sort()).toEqual(["bottomRack", "topRack"]);
    expect(acceptableZones(grid, "saucepan")).toEqual(["bottomRack"]);
    expect(acceptableZones(grid, "dinnerPlate")).toEqual(["topRack"]);
    expect(acceptableZones(grid, "smallPlate")).toEqual(["topRack"]);
    expect(dishSpanCm("bowl")).toBeLessThan(18);
  });

  it("Level 1: bowl on the top rack earns full zone credit and the load is Dad-Approved", () => {
    const load = Load.forLevel(LEVELS[0]);
    const rs = load.applyAll([
      p("pot", "upsideDown", -10, -8),
      p("bowl", "upsideDown", 12, -9, "top"),
      p("s1", "upright", -14, -5, "top"),
      p("s2", "upright", -14, 1, "top"),
    ]);
    for (const r of rs) expect(r.ok, `${r.itemId}: ${r.message}`).toBe(true);
    const s = load.startWash();
    expect(s.components.zone).toBe(100);
    expect(s.rank).toBe("Dad-Approved");
    expect(s.why.join(" ")).not.toMatch(/bowl.*belongs/i);
  });

  it("Level 1: bowl on the bottom rack still earns full zone credit", () => {
    const load = Load.forLevel(LEVELS[0]);
    load.applyAll([
      p("pot", "upsideDown", -10, -8),
      p("bowl", "upsideDown", -2, 12),
      p("s1", "upright", -14, -5, "top"),
      p("s2", "upright", -14, 1, "top"),
    ]);
    expect(load.startWash().components.zone).toBe(100);
  });

  it("cookware on the top rack is still marked down and the Why? explains why", () => {
    const load = new Load([
      { id: "pot", archetype: "saucepan" },
      { id: "s1", archetype: "smallPlate" },
    ]);
    expect(load.place(p("pot", "sideLeft", -8, -8, "top")).ok).toBe(true);
    expect(load.place(p("s1", "upright", -14, -5, "top")).ok).toBe(true);
    const s = load.startWash();
    expect(s.components.zone).toBeLessThan(100);
    expect(s.why.join(" ")).toMatch(/cookware belongs on the bottom rack/);
  });

  it("small plate on the bottom rack gives a sensible Why? explanation", () => {
    const load = Load.forLevel(LEVELS[0]);
    const rs = load.applyAll([
      p("pot", "upsideDown", -10, -8),
      p("bowl", "upsideDown", 12, -9, "top"),
      p("s1", "flat", -10, 12, "bottom"),
      p("s2", "upright", -14, -5, "top"),
    ]);
    for (const r of rs) expect(r.ok, `${r.itemId}: ${r.message}`).toBe(true);
    const s = load.startWash();
    expect(s.components.zone).toBeLessThan(100);
    expect(s.why.join(" ")).toMatch(/plates belong in the top-rack slots/i);
    expect(s.why.join(" ")).not.toMatch(/large small plate/i);
  });

  it("Levels 2-5 still define sensible acceptable zones for every item", () => {
    for (const lvl of LEVELS.slice(1)) {
      const grid = Load.forLevel(lvl).grid;
      for (const it of lvl.items) {
        const zones = acceptableZones(grid, it.archetype);
        expect(zones.length).toBeGreaterThan(0);
        if (it.archetype === "saucepan" || it.archetype === "skillet" || it.archetype === "bakingSheet") {
          expect(zones).toEqual(["bottomRack"]);
        }
      }
    }
  });
});
