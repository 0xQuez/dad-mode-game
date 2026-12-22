import { describe, expect, it } from "vitest";
import { LEVELS, Load, crowdingFactor, loadDensity } from "../index";
import type { PlacementRequest, RackId } from "../types";

const p = (itemId: string, orientation: string, x: number, z: number, rack: RackId = "bottom"): PlacementRequest => ({
  itemId,
  orientation,
  rack,
  x,
  z,
});

function playLevel1(ps: PlacementRequest[]) {
  const load = Load.forLevel(LEVELS[0]);
  const results = load.applyAll(ps);
  for (const r of results) expect(r.ok, `${r.itemId}: ${r.message}`).toBe(true);
  return load.startWash();
}

describe("sparse Level 1 scoring", () => {
  // Saucepan and bowl apart on the bottom rack, plates on the top rack, nothing nested.
  const spaced = [
    p("pot", "upsideDown", -10, -8),
    p("bowl", "upsideDown", -2, 12),
    p("s1", "upright", -14, -5, "top"),
    p("s2", "upright", -14, 1, "top"),
  ];
  const nested = LEVELS[0].solutions.dadApproved.placements;

  it("treats Level 1 as a sparse load and the later levels as crowded", () => {
    expect(crowdingFactor(loadDensity(Load.forLevel(LEVELS[0]).grid))).toBe(0);
    for (const lv of LEVELS.slice(1)) {
      expect(crowdingFactor(loadDensity(Load.forLevel(lv).grid)), lv.name).toBe(1);
    }
  });

  it("a reasonably separated Level 1 load (bowl on bottom, nothing nested) is Dad-Approved near max", () => {
    const s = playLevel1(spaced);
    expect(s.nestedPairs).toHaveLength(0);
    expect(s.washPassed).toBe(true);
    expect(s.rank).toBe("Dad-Approved");
    expect(s.dadScore).toBeGreaterThanOrEqual(95);
  });

  it("nesting the bowl scores about the same as spacing it out, not much higher", () => {
    const a = playLevel1(spaced);
    const b = playLevel1(nested);
    expect(b.nestedPairs.length).toBeGreaterThan(0);
    expect(b.rank).toBe("Dad-Approved");
    expect(Math.abs(b.dadScore - a.dadScore)).toBeLessThanOrEqual(3);
  });

  it("Why? and hints do not push nesting in a sparse level", () => {
    const s = playLevel1(spaced);
    const why = s.why.join(" ");
    expect(why).not.toMatch(/would share its footprint/i);
    expect(why).toMatch(/light load/i);
    expect(LEVELS[0].teaches).toMatch(/optional/i);
  });
});
