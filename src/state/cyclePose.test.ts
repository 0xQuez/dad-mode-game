import { describe, expect, it } from "vitest";
import { LEVELS, Load, poseCycleFor, samePoseShape, type RackId } from "../engine";
import { cyclePoseSelection, type ActiveSelection } from "./useGameState";
import { shortOrientationLabel } from "./orientations";

const level1 = LEVELS[0];

function sel(itemId: string, archetype: ActiveSelection["archetype"], orientation: string, rack: RackId, x = 0, z = 0): ActiveSelection {
  return { itemId, archetype, orientation, rack, x, z, wasPlaced: false };
}

const ok = (load: Load, s: ActiveSelection) =>
  load.preview({ itemId: s.itemId, orientation: s.orientation, rack: s.rack, x: s.x, z: s.z }).ok;

const dishes = [
  { itemId: "pot", archetype: "saucepan" as const, rack: "bottom" as RackId, start: "upsideDown", count: 7 },
  { itemId: "bowl", archetype: "bowl" as const, rack: "top" as RackId, start: "upsideDown", count: 5 },
  { itemId: "s1", archetype: "smallPlate" as const, rack: "top" as RackId, start: "upright", count: 3 },
];

describe("Rotate cycle (Level 1)", () => {
  it("pose counts: saucepan 7, bowl 5, small plate 3, all visually distinct", () => {
    for (const d of dishes) {
      const cycle = poseCycleFor(d.archetype, d.rack);
      expect(cycle.length).toBe(d.count);
      for (let i = 0; i < cycle.length; i++)
        for (let j = i + 1; j < cycle.length; j++)
          expect(samePoseShape(d.archetype, cycle[i], cycle[j])).toBe(false);
    }
  });

  it("cycles forward through every pose and wraps back to the start", () => {
    for (const d of dishes) {
      const load = Load.forLevel(level1);
      let s = sel(d.itemId, d.archetype, d.start, d.rack);
      const seen = [s.orientation];
      for (let k = 0; k < d.count; k++) {
        s = cyclePoseSelection(load, s, 1);
        expect(s.manualOrientation).toBe(true);
        seen.push(s.orientation);
      }
      expect(seen.slice(0, d.count).map((o) => poseCycleFor(d.archetype, d.rack).indexOf(o))).toEqual(
        Array.from({ length: d.count }, (_, i) => i),
      );
      expect(samePoseShape(d.archetype, seen[d.count], d.start)).toBe(true);
    }
  });

  it("reverses: back then forward returns to the same pose", () => {
    for (const d of dishes) {
      const load = Load.forLevel(level1);
      const start = sel(d.itemId, d.archetype, d.start, d.rack);
      const back = cyclePoseSelection(load, start, -1);
      const cycle = poseCycleFor(d.archetype, d.rack);
      expect(samePoseShape(d.archetype, back.orientation, cycle[cycle.length - 1])).toBe(true);
      const fwd = cyclePoseSelection(load, back, 1);
      expect(samePoseShape(d.archetype, fwd.orientation, d.start)).toBe(true);
    }
  });

  it("bowl order: face-down -> on edge facing front -> right -> back -> left -> face-down", () => {
    const load = Load.forLevel(level1);
    let s = sel("bowl", "bowl", "upsideDown", "top");
    const labels: string[] = [];
    for (let k = 0; k < 5; k++) {
      s = cyclePoseSelection(load, s, 1);
      labels.push(shortOrientationLabel("bowl", s.orientation));
    }
    expect(labels).toEqual([
      "On Edge · Facing Front",
      "On Edge · Facing Right",
      "On Edge · Facing Back",
      "On Edge · Facing Left",
      "Upside-Down",
    ]);
  });

  it("lands only on valid poses (kept in place or nudged to a fitting spot)", () => {
    for (const d of dishes) {
      const load = Load.forLevel(level1);
      for (const dir of [1, -1] as const) {
        let s = sel(d.itemId, d.archetype, d.start, d.rack, 18, 18);
        for (let k = 0; k < d.count * 2; k++) {
          s = cyclePoseSelection(load, s, dir);
          expect(ok(load, s)).toBe(true);
        }
      }
    }
  });

  it("returns from a Fine-tune pose to the cycle", () => {
    const load = Load.forLevel(level1);
    const s = cyclePoseSelection(load, sel("bowl", "bowl", "mouthUp", "top"), 1);
    expect(poseCycleFor("bowl", "top").some((o) => samePoseShape("bowl", o, s.orientation))).toBe(true);
  });

  it("a Fine-tune Y spin that changes nothing visible is undone before stepping", () => {
    const load = Load.forLevel(level1);
    // Face-down bowl spun 90° around Y still looks face-down.
    const spun = { ...sel("bowl", "bowl", "upsideDownLeft", "top"), fineSpin: 1, manualOrientation: true };
    const s = cyclePoseSelection(load, spun, 1);
    expect(shortOrientationLabel("bowl", s.orientation)).toBe("On Edge · Facing Front");
  });
});
