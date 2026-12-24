import { describe, expect, it } from "vitest";
import levelOptima from "../../generated/levelOptima.json" with { type: "json" };
import { getGridLevel } from "../levels.ts";
import { scoreGridLoad, matchingSetPoints } from "../scoring.ts";
import type { GridPlacement, LevelOptimum } from "../types.ts";

describe("grid scoring formula, bonuses, early-wash penalty & proof", () => {
  const level1 = getGridLevel("sunday-basics")!;
  const opt1 = (levelOptima as Record<string, LevelOptimum>)["sunday-basics"];

  it("awards 100% optimal + Nesting + 3x Matching Set + Crevice = 1,165 pts (3 stars) on Level 1 perfect run", () => {
    const perfect: GridPlacement[] = [
      { itemId: "pot", rack: "bottom", x: 3, z: 4, orientationId: "upsideDown_S" },
      { itemId: "bowl", rack: "bottom", x: 3, z: 4, orientationId: "upsideDown", hostItemId: "pot" },
      { itemId: "s1", rack: "top", x: 1, z: 2, orientationId: "upright_EW" },
      { itemId: "s2", rack: "top", x: 1, z: 3, orientationId: "upright_EW" },
      { itemId: "s3", rack: "top", x: 1, z: 4, orientationId: "upright_EW" },
      { itemId: "spat", rack: "top", x: 5, z: 2, orientationId: "flatCrevice_NS" },
    ];

    const score = scoreGridLoad(level1, perfect, opt1);
    expect(score.complete).toBe(true);
    expect(score.yourUnits).toBe(39);
    expect(score.optimalUnits).toBe(39);
    expect(score.efficiencyPct).toBe(100);
    expect(score.basePoints).toBe(1000);
    expect(score.nestingCount).toBe(1);
    expect(score.nestingBonus).toBe(50);
    expect(score.matchingSets).toHaveLength(1);
    expect(score.setBonus).toBe(75);
    expect(score.creviceItemIds).toEqual(["spat"]);
    expect(score.creviceBonus).toBe(40);
    expect(score.earlyWashPenalty).toBe(0);
    expect(score.totalPoints).toBe(1165);
    expect(score.stars).toBe(3);
    expect(score.rank).toBe("Dad-Approved");
    expect(score.mathematicallyOptimal).toBe(true);
    expect(score.proof.deltaTips).toHaveLength(0);
  });

  it("scores an unnested load at 88.6% (886 pts, 2 stars) with an actionable nesting tip", () => {
    const unnested: GridPlacement[] = [
      { itemId: "pot", rack: "bottom", x: 3, z: 4, orientationId: "upsideDown_S" },
      { itemId: "bowl", rack: "bottom", x: 8, z: 2, orientationId: "upsideDown" },
      { itemId: "s1", rack: "top", x: 1, z: 2, orientationId: "upright_EW" },
      { itemId: "s2", rack: "top", x: 1, z: 4, orientationId: "upright_EW" },
      { itemId: "s3", rack: "top", x: 1, z: 6, orientationId: "upright_EW" },
      { itemId: "spat", rack: "top", x: 8, z: 8, orientationId: "flatCrevice_NS" },
    ];

    const score = scoreGridLoad(level1, unnested, opt1);
    expect(score.yourUnits).toBe(44);
    expect(score.efficiencyPct).toBe(88.6);
    expect(score.basePoints).toBe(886);
    expect(score.nestingBonus).toBe(0);
    expect(score.setBonus).toBe(0);
    expect(score.creviceBonus).toBe(0);
    expect(score.totalPoints).toBe(886);
    expect(score.stars).toBe(2);
    expect(score.mathematicallyOptimal).toBe(false);
    expect(score.proof.deltaTips.some((t) => t.includes("Nest it inside"))).toBe(true);
  });

  it("applies the early-wash penalty (-150 pts per leftover dish) and prevents efficiency gaming", () => {
    const partial: GridPlacement[] = [
      { itemId: "pot", rack: "bottom", x: 3, z: 4, orientationId: "upsideDown_S" },
      { itemId: "bowl", rack: "bottom", x: 3, z: 4, orientationId: "upsideDown", hostItemId: "pot" },
      { itemId: "s1", rack: "top", x: 1, z: 2, orientationId: "upright_EW" },
    ];

    const score = scoreGridLoad(level1, partial, opt1);
    expect(score.complete).toBe(false);
    expect(score.leftoverCount).toBe(3);
    expect(score.earlyWashPenalty).toBe(450);
    expect(score.efficiencyPct).toBeLessThan(100);
    expect(score.stars).toBe(1);
    expect(score.mathematicallyOptimal).toBe(false);
  });

  it("scales matching set points cleanly for 3, 4, and 5+ matching dishes", () => {
    expect(matchingSetPoints(2)).toBe(0);
    expect(matchingSetPoints(3)).toBe(75);
    expect(matchingSetPoints(4)).toBe(110);
    expect(matchingSetPoints(5)).toBe(150);
    expect(matchingSetPoints(7)).toBe(150);
  });
});
