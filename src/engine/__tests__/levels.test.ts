import { describe, expect, it } from "vitest";
import { Load } from "../game";
import { LEVELS } from "../levels";
import type { LevelSolution } from "../types";

function play(levelIndex: number, sol: LevelSolution) {
  const load = Load.forLevel(LEVELS[levelIndex]);
  const results = load.applyAll(sol.placements);
  return { load, results, score: load.startWash() };
}

describe("levels", () => {
  it("has the five V1 levels in order", () => {
    expect(LEVELS.map((l) => l.name)).toEqual([
      "Sunday Basics",
      "Clearance Check",
      "Dinner Party",
      "Baking Sheet Trap",
      "Thanksgiving Boss Load",
    ]);
  });

  LEVELS.forEach((level, i) => {
    describe(`${level.index}. ${level.name}`, () => {
      it("every level item is placed exactly once in each reference solution", () => {
        for (const sol of [level.solutions.passable, level.solutions.dadApproved]) {
          expect(sol.placements.map((q) => q.itemId).sort()).toEqual(level.items.map((q) => q.id).sort());
        }
      });

      it("passable solution: all placements valid and the wash passes", () => {
        const { results, score } = play(i, level.solutions.passable);
        for (const r of results) expect(r.ok, `${r.itemId}: ${r.message}`).toBe(true);
        expect(score.complete).toBe(true);
        expect(score.washPassed).toBe(true);
        expect(score.sprayWandBlocked).toBe(false);
      });

      it("Dad-Approved solution: all placements valid, passes, and scores higher", () => {
        const pass = play(i, level.solutions.passable).score;
        const { results, score } = play(i, level.solutions.dadApproved);
        for (const r of results) expect(r.ok, `${r.itemId}: ${r.message}`).toBe(true);
        expect(score.complete).toBe(true);
        expect(score.washPassed).toBe(true);
        expect(score.dadScore).toBeGreaterThan(pass.dadScore);
        expect(score.totalScore).toBeGreaterThan(pass.totalScore);
      });
    });
  });

  it("elegant solutions for all 5 levels reach the Dad-Approved rank (85+)", () => {
    for (let i = 0; i < LEVELS.length; i++) {
      const s = play(i, LEVELS[i].solutions.dadApproved).score;
      expect(s.rank, LEVELS[i].name).toBe("Dad-Approved");
      expect(s.dadScore, LEVELS[i].name).toBeGreaterThanOrEqual(85);
    }
  });

  it("an incomplete load cannot pass the wash", () => {
    const load = Load.forLevel(LEVELS[0]);
    load.place(LEVELS[0].solutions.passable.placements[0]);
    const s = load.startWash();
    expect(s.washPassed).toBe(false);
    expect(s.rank).toBe("Incomplete");
  });
});
