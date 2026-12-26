import { describe, expect, it } from "vitest";
import { FOOTPRINTS, getFootprint } from "../footprints.ts";
import { GRID_LEVELS } from "../levels.ts";

describe("grid footprints & resolved design rules", () => {
  it("defines footprints for all 11 archetypes with positive volumes", () => {
    expect(Object.keys(FOOTPRINTS)).toHaveLength(11);
    for (const [arch, defs] of Object.entries(FOOTPRINTS)) {
      expect(defs.length, arch).toBeGreaterThan(0);
      for (const fp of defs) {
        expect(fp.cells.length, `${arch}:${fp.orientationId}`).toBeGreaterThan(0);
        expect(fp.volumeCm3, `${arch}:${fp.orientationId}`).toBeGreaterThan(0);
      }
    }
  });

  it("restricts dinner plates to the bottom rack only and upright poses only", () => {
    for (const fp of FOOTPRINTS.dinnerPlate) {
      expect(fp.allowedRacks).toEqual(["bottom"]);
      expect(fp.orientationId).toMatch(/^upright_/);
      expect(fp.cells).toHaveLength(5);
    }
  });

  it("has no flat poses for small plates (upright in prong slots only, 5 units wide so they center on col 6)", () => {
    for (const fp of FOOTPRINTS.smallPlate) {
      expect(fp.orientationId).toMatch(/^upright_/);
      expect(fp.cells).toHaveLength(5);
    }
  });

  it("disallows sideways poses for deep saucepans (upsideDown only)", () => {
    expect(FOOTPRINTS.saucepan.every((f) => f.orientationId.startsWith("upsideDown_"))).toBe(true);
    expect(FOOTPRINTS.saucepan.every((f) => f.cells.length === 24)).toBe(true);
    expect(FOOTPRINTS.saucepan.every((f) => f.allowedRacks.length === 1 && f.allowedRacks[0] === "bottom")).toBe(true);
  });

  it("allows sideways / on-edge poses only for thin skillets and baking sheets", () => {
    expect(FOOTPRINTS.skillet.some((f) => f.orientationId === "sideLeft")).toBe(true);
    expect(FOOTPRINTS.bakingSheet.some((f) => f.orientationId === "upright_EW")).toBe(true);
  });

  it("requires silverware to stand upright in the basket (1x1)", () => {
    expect(FOOTPRINTS.silverware).toHaveLength(1);
    const sw = FOOTPRINTS.silverware[0];
    expect(sw.requiresBasket).toBe(true);
    expect(sw.cells).toHaveLength(1);
    expect(sw.allowedRacks).toEqual(["bottom"]);
  });

  it("shares identical footprints across variants of the same archetype", () => {
    const l1 = GRID_LEVELS[0];
    const plates = l1.items.filter((i) => i.archetype === "smallPlate");
    expect(plates).toHaveLength(3);
    const fp0 = getFootprint(plates[0].archetype, "upright_EW");
    const fp1 = getFootprint(plates[1].archetype, "upright_EW");
    expect(fp0).toBe(fp1);
  });
});
