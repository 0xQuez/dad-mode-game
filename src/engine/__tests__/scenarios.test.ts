import { describe, expect, it } from "vitest";
import { Load } from "../game";
import type { ItemSpec, PlacementRequest, RackId } from "../types";

// The five scenarios from the approved 3D mockup: saucepan, bowl, two plates.
const ITEMS: ItemSpec[] = [
  { id: "pot", archetype: "saucepan" },
  { id: "bowl", archetype: "bowl" },
  { id: "p1", archetype: "dinnerPlate" },
  { id: "p2", archetype: "dinnerPlate" },
];
const p = (itemId: string, orientation: string, x: number, z: number, rack: RackId = "bottom"): PlacementRequest => ({
  itemId,
  orientation,
  rack,
  x,
  z,
});

export const SCENARIOS = {
  flat: [p("pot", "upsideDown", -8, -6), p("bowl", "upsideDown", -12, 14), p("p1", "upright", 6, 7), p("p2", "upright", 6, 13)],
  wall: [p("pot", "sideLeft", -20, -6), p("bowl", "upsideDown", -2, 12), p("p1", "upright", 6, -17), p("p2", "upright", 6, -11)],
  top: [p("pot", "sideLeft", -20, -6), p("bowl", "upsideDown", -2, 12), p("p1", "upright", -14, -5, "top"), p("p2", "upright", -14, 1, "top")],
  nest: [p("pot", "upsideDown", -6, -2), p("bowl", "upsideDown", -6, -2), p("p1", "upright", -14, -5, "top"), p("p2", "upright", -14, 1, "top")],
  blocked: [p("pot", "upsideDown", -3, -3), p("p1", "upright", -3, -3), p("bowl", "upsideDown", -14, 14), p("p2", "upright", -14, 1, "top")],
};

function play(ps: PlacementRequest[]) {
  const load = new Load(ITEMS);
  const results = load.applyAll(ps);
  for (const r of results) expect(r.ok, `${r.itemId}: ${r.message}`).toBe(true);
  return { load, results, score: load.startWash() };
}

describe("approved mockup scenarios", () => {
  const flat = play(SCENARIOS.flat).score;
  const wall = play(SCENARIOS.wall).score;
  const top = play(SCENARIOS.top).score;
  const nest = play(SCENARIOS.nest).score;
  const blockedRun = play(SCENARIOS.blocked);
  const blocked = blockedRun.score;

  it("1. Flat Pot (Sloppy): passes with a modest score", () => {
    expect(flat.washPassed).toBe(true);
    expect(flat.tier).toBe("passable");
    expect(flat.nestedPairs).toHaveLength(0);
  });

  it("2. Wall-Tipped Pot: smaller footprint beats the flat pot", () => {
    expect(wall.washPassed).toBe(true);
    expect(wall.bottomFootprintCm2).toBeLessThan(flat.bottomFootprintCm2);
    expect(wall.components.volume).toBeGreaterThan(flat.components.volume);
    expect(wall.dadScore).toBeGreaterThan(flat.dadScore);
  });

  it("3. Top-Rack Plates: zone bonus beats plates on the bottom", () => {
    expect(top.washPassed).toBe(true);
    expect(top.components.zone).toBeGreaterThan(wall.components.zone);
    expect(top.dadScore).toBeGreaterThan(wall.dadScore);
  });

  it("4. Hollow Nesting: Dad-Approved, best score, multiplier near 3x", () => {
    expect(nest.washPassed).toBe(true);
    expect(nest.tier).toBe("dad-approved");
    expect(nest.rank).toBe("Dad-Approved");
    expect(nest.nestedPairs).toEqual([expect.objectContaining({ hostId: "pot", guestId: "bowl" })]);
    expect(nest.dadScore).toBeGreaterThan(top.dadScore);
    expect(nest.multiplier).toBeGreaterThanOrEqual(2.5);
    expect(nest.multiplier).toBeLessThanOrEqual(3);
    expect(nest.why.join(" ")).toMatch(/Hollow nesting/);
  });

  it("scenario order matches the mockup: flat < wall < top < nest", () => {
    expect(flat.totalScore).toBeLessThan(wall.totalScore);
    expect(wall.totalScore).toBeLessThan(top.totalScore);
    expect(top.totalScore).toBeLessThan(nest.totalScore);
  });

  it("5. Spray-Wand Blocked: placement allowed and flagged, wash jams with a Why? naming the blocker", () => {
    const blocker = blockedRun.results[1];
    expect(blocker.ok).toBe(true);
    expect(blocker.sprayWandBlocked).toBe(true);
    expect(blocker.sprayWandBlockedBy).toEqual(["p1"]);
    expect(blocked.washPassed).toBe(false);
    expect(blocked.rank).toBe("Jammed");
    expect(blocked.sprayWandBlocked).toBe(true);
    expect(blocked.sprayWandBlockedBy).toEqual(["p1"]);
    expect(blocked.multiplier).toBe(0);
    expect(blocked.totalScore).toBe(0);
    expect(blocked.why[0]).toMatch(/spray wand jammed/i);
    expect(blocked.why[0]).toContain("p1");
  });

  it("multipliers stay within 1.0x–3.0x for passing loads", () => {
    for (const s of [flat, wall, top, nest]) {
      expect(s.multiplier).toBeGreaterThanOrEqual(1);
      expect(s.multiplier).toBeLessThanOrEqual(3);
    }
  });

  it("is deterministic", () => {
    expect(play(SCENARIOS.nest).score).toEqual(nest);
  });
});
